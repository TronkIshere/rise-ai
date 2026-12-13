// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {CampaignEscrow} from "../src/CampaignEscrow.sol";
import {CampaignEscrowBase} from "./CampaignEscrow.t.sol";

contract DonorDisputeTest is CampaignEscrowBase {
    bytes32 internal constant SECRET = keccak256("donor root secret");

    function _milestoneSecret(bytes32 milestoneId) internal pure returns (bytes32) {
        return sha256(abi.encodePacked(SECRET, milestoneId));
    }

    function _leaf(bytes32 milestoneId) internal pure returns (bytes32) {
        return sha256(abi.encodePacked(milestoneId, sha256(abi.encodePacked(_milestoneSecret(milestoneId)))));
    }

    function _leaves() internal pure returns (bytes32[] memory leaves) {
        leaves = new bytes32[](2);
        leaves[0] = _leaf(M1);
        leaves[1] = _leaf(M2);
    }

    function _root() internal pure returns (bytes32) {
        return sha256(abi.encodePacked(_leaves()));
    }

    function _donate() internal override {
        bytes32 root = _root();
        vm.prank(operator);
        escrow.recordContribution(CAMPAIGN, DONATION, DONATED, root);
    }

    function _dispute(bytes32 milestoneId) internal returns (bytes32 id) {
        bytes32 secret = _milestoneSecret(milestoneId);
        bytes32[] memory leaves = _leaves();
        vm.prank(stranger);
        escrow.openDonorDispute(CAMPAIGN, DONATION, milestoneId, secret, leaves);
        id = escrow.donorDisputeId(DONATION, milestoneId);
    }

    function test_theRootIsRecordedWithTheContribution() public {
        _open();
        bytes32 root = _root();
        vm.expectEmit(address(escrow));
        emit CampaignEscrow.DisputeRootRecorded(CAMPAIGN, DONATION, root);
        _donate();
        assertEq(escrow.getDisputeRoot(CAMPAIGN, DONATION), root);
        assertEq(escrow.DONOR_DISPUTE_MAX(), 7 days);
    }

    function test_anyoneHoldingTheSecretOpensADisputeThatBlocksQueueing() public {
        _readyToQueue();
        vm.expectEmit(address(escrow));
        emit CampaignEscrow.DonorDisputeOpened(
            CAMPAIGN, M1, escrow.donorDisputeId(DONATION, M1), DONATION, uint64(block.timestamp) + 7 days
        );
        _dispute(M1);
        assertEq(escrow.openDonorDisputeCount(CAMPAIGN, M1), 1);
        vm.prank(approver);
        vm.expectRevert(CampaignEscrow.MilestoneDisputed.selector);
        escrow.queueRelease(CAMPAIGN, REQUEST);
    }

    function test_aDisputeInsideTheWindowBlocksExecution() public {
        _readyToQueue();
        _queue();
        _dispute(M1);
        vm.warp(block.timestamp + DELAY);
        vm.expectRevert(CampaignEscrow.MilestoneDisputed.selector);
        escrow.executeRelease(CAMPAIGN, REQUEST);
        assertEq(token.balanceOf(beneficiary), 0);
    }

    function test_aDisputeOnOneMilestoneLeavesTheOthersFree() public {
        _readyToQueue();
        _dispute(M2);
        _queue();
        vm.warp(block.timestamp + DELAY);
        escrow.executeRelease(CAMPAIGN, REQUEST);
        assertEq(token.balanceOf(beneficiary), RESERVE_AMOUNT);
    }

    function test_aWrongSecretOrAlteredLeavesAreRefused() public {
        _readyToQueue();
        bytes32[] memory leaves = _leaves();
        vm.expectRevert(CampaignEscrow.BadDisputeProof.selector);
        escrow.openDonorDispute(CAMPAIGN, DONATION, M1, keccak256("guess"), leaves);
        leaves[1] = keccak256("forged");
        bytes32 secret = _milestoneSecret(M1);
        vm.expectRevert(CampaignEscrow.BadDisputeProof.selector);
        escrow.openDonorDispute(CAMPAIGN, DONATION, M1, secret, leaves);
    }

    /// The secret revealed for one milestone must not open a dispute on another.
    function test_aRevealedMilestoneSecretCannotBeReusedOnAnotherMilestone() public {
        _readyToQueue();
        _dispute(M1);
        bytes32 revealed = _milestoneSecret(M1);
        bytes32[] memory leaves = _leaves();
        vm.expectRevert(CampaignEscrow.BadDisputeProof.selector);
        escrow.openDonorDispute(CAMPAIGN, DONATION, M2, revealed, leaves);
    }

    function test_aDonationWithoutARootHasNoDisputeRight() public {
        _open();
        vm.prank(operator);
        escrow.recordContribution(CAMPAIGN, DONATION, DONATED, bytes32(0));
        bytes32 secret = _milestoneSecret(M1);
        bytes32[] memory leaves = _leaves();
        vm.expectRevert(CampaignEscrow.BadDisputeProof.selector);
        escrow.openDonorDispute(CAMPAIGN, DONATION, M1, secret, leaves);
    }

    function test_oneDisputePerDonationAndMilestoneEvenAfterItCloses() public {
        _readyToQueue();
        bytes32 id = _dispute(M1);
        vm.prank(guardian);
        escrow.closeDonorDispute(CAMPAIGN, id);
        bytes32 secret = _milestoneSecret(M1);
        bytes32[] memory leaves = _leaves();
        vm.expectRevert(CampaignEscrow.AlreadyRecorded.selector);
        escrow.openDonorDispute(CAMPAIGN, DONATION, M1, secret, leaves);
    }

    function test_thePlatformCannotCloseADonorDisputeBeforeItExpires() public {
        _readyToQueue();
        bytes32 id = _dispute(M1);
        uint64 expiresAt = uint64(block.timestamp) + 7 days;
        address[5] memory platform = [operator, approver, admin, pauser, treasury];
        for (uint256 i; i < platform.length; ++i) {
            vm.prank(platform[i]);
            vm.expectRevert(abi.encodeWithSelector(CampaignEscrow.DisputeNotExpired.selector, expiresAt));
            escrow.closeDonorDispute(CAMPAIGN, id);
        }
        vm.prank(operator);
        vm.expectRevert(CampaignEscrow.UnknownRecord.selector);
        escrow.closeDispute(CAMPAIGN, id);
        assertEq(escrow.openDonorDisputeCount(CAMPAIGN, M1), 1);
    }

    function test_theGuardianClosesEarlyAndTheReleaseProceeds() public {
        _readyToQueue();
        bytes32 id = _dispute(M1);
        vm.prank(guardian);
        vm.expectEmit(address(escrow));
        emit CampaignEscrow.DonorDisputeClosed(CAMPAIGN, M1, id, guardian, false);
        escrow.closeDonorDispute(CAMPAIGN, id);
        _queue();
        vm.warp(block.timestamp + DELAY);
        escrow.executeRelease(CAMPAIGN, REQUEST);
        assertEq(token.balanceOf(beneficiary), RESERVE_AMOUNT);
    }

    function test_anyoneClosesAnExpiredDispute() public {
        _readyToQueue();
        bytes32 id = _dispute(M1);
        vm.warp(block.timestamp + 7 days);
        vm.prank(stranger);
        vm.expectEmit(address(escrow));
        emit CampaignEscrow.DonorDisputeClosed(CAMPAIGN, M1, id, stranger, true);
        escrow.closeDonorDispute(CAMPAIGN, id);
        vm.prank(stranger);
        vm.expectRevert(CampaignEscrow.InvalidRecordStatus.selector);
        escrow.closeDonorDispute(CAMPAIGN, id);
        _queue();
    }

    function test_aFullyRefundedDonationCannotDispute() public {
        _open();
        _donate();
        bytes32 refundId = keccak256("full-refund");
        vm.prank(operator);
        escrow.reserveRefund(CAMPAIGN, DONATION, refundId, DONATED);
        vm.prank(approver);
        escrow.recordRefund(CAMPAIGN, refundId);
        bytes32 secret = _milestoneSecret(M1);
        bytes32[] memory leaves = _leaves();
        vm.expectRevert(CampaignEscrow.InvalidRecordStatus.selector);
        escrow.openDonorDispute(CAMPAIGN, DONATION, M1, secret, leaves);
    }

    function test_disputesWorkWhilePaused() public {
        _readyToQueue();
        vm.prank(pauser);
        escrow.pause();
        _dispute(M1);
        assertEq(escrow.openDonorDisputeCount(CAMPAIGN, M1), 1);
    }
}
