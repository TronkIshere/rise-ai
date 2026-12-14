// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IAccessControl} from "@openzeppelin/contracts/access/IAccessControl.sol";
import {CampaignEscrow} from "../src/CampaignEscrow.sol";
import {RiseVND} from "../src/RiseVND.sol";
import {CampaignEscrowBase} from "./CampaignEscrow.t.sol";

contract CoSignerTest is CampaignEscrowBase {
    bytes32 internal constant CO_SIGNER_ROLE = keccak256("CO_SIGNER_ROLE");
    bytes32 internal constant GUARDIAN_ROLE = keccak256("GUARDIAN_ROLE");

    function _reservedWithEvidence() internal {
        _open();
        _donate();
        _reserve();
        _acceptEvidence();
    }

    function test_constructor_givesTheCoSignerItsOwnRoleAdmin() public view {
        assertTrue(escrow.hasRole(CO_SIGNER_ROLE, coSigner));
        assertEq(escrow.getRoleAdmin(CO_SIGNER_ROLE), CO_SIGNER_ROLE);
    }

    function test_constructor_refusesACoSignerThatIsThePlatformOrTheGuardian() public {
        RiseVND t = new RiseVND(address(this));
        address[4] memory bad = [admin, treasury, guardian, address(0)];
        for (uint256 i; i < bad.length; ++i) {
            vm.expectRevert(CampaignEscrow.GuardianConflict.selector);
            new CampaignEscrow(admin, t, treasury, MIN_DELAY, guardian, bad[i]);
        }
    }

    function test_aReleaseCannotBeQueuedWithoutTheCoSign() public {
        _reservedWithEvidence();
        vm.prank(approver);
        vm.expectRevert(CampaignEscrow.NotCoSigned.selector);
        escrow.queueRelease(CAMPAIGN, REQUEST);
    }

    function test_afterTheCoSignTheReleaseRunsToTheBeneficiary() public {
        _reservedWithEvidence();
        vm.prank(coSigner);
        vm.expectEmit(address(escrow));
        emit CampaignEscrow.ReleaseCoSigned(CAMPAIGN, M1, REQUEST, coSigner);
        escrow.coSignRelease(CAMPAIGN, REQUEST);
        assertEq(escrow.getCoSign(CAMPAIGN, REQUEST).coSigner, coSigner);
        assertEq(escrow.getCoSign(CAMPAIGN, REQUEST).coSignedAt, block.timestamp);
        _queue();
        vm.warp(block.timestamp + DELAY);
        escrow.executeRelease(CAMPAIGN, REQUEST);
        assertEq(token.balanceOf(beneficiary), RESERVE_AMOUNT);
    }

    function test_noPlatformKeyCanCoSign() public {
        _reservedWithEvidence();
        address[5] memory platform = [operator, approver, admin, pauser, guardian];
        for (uint256 i; i < platform.length; ++i) {
            vm.prank(platform[i]);
            vm.expectRevert(abi.encodeWithSelector(IAccessControl.AccessControlUnauthorizedAccount.selector, platform[i], CO_SIGNER_ROLE));
            escrow.coSignRelease(CAMPAIGN, REQUEST);
        }
    }

    function test_onlyAReservedRequestCanBeCoSignedAndOnlyOnce() public {
        _open();
        vm.prank(coSigner);
        vm.expectRevert(CampaignEscrow.UnknownRecord.selector);
        escrow.coSignRelease(CAMPAIGN, REQUEST);
        _donate();
        _reserve();
        _coSign();
        vm.prank(coSigner);
        vm.expectRevert(CampaignEscrow.AlreadyRecorded.selector);
        escrow.coSignRelease(CAMPAIGN, REQUEST);
    }

    function test_aCancelledRequestCannotBeCoSignedAndTheFundsReturn() public {
        _reservedWithEvidence();
        uint256 available = escrow.getCampaign(CAMPAIGN).available;
        vm.prank(operator);
        escrow.cancelReservation(CAMPAIGN, REQUEST);
        assertEq(escrow.getCampaign(CAMPAIGN).available, available + RESERVE_AMOUNT);
        vm.prank(coSigner);
        vm.expectRevert(CampaignEscrow.InvalidRecordStatus.selector);
        escrow.coSignRelease(CAMPAIGN, REQUEST);
    }

    function test_thePlatformAdminCanNeitherAppointNorRevokeACoSigner() public {
        address successor = makeAddr("successor");
        vm.startPrank(admin);
        vm.expectRevert(abi.encodeWithSelector(IAccessControl.AccessControlUnauthorizedAccount.selector, admin, CO_SIGNER_ROLE));
        escrow.grantRole(CO_SIGNER_ROLE, successor);
        vm.expectRevert(abi.encodeWithSelector(IAccessControl.AccessControlUnauthorizedAccount.selector, admin, CO_SIGNER_ROLE));
        escrow.revokeRole(CO_SIGNER_ROLE, coSigner);
        vm.stopPrank();
    }

    function test_theCoSignerHandsOverWithoutARedeployment() public {
        address successor = makeAddr("successor");
        vm.startPrank(coSigner);
        escrow.grantRole(CO_SIGNER_ROLE, successor);
        escrow.renounceRole(CO_SIGNER_ROLE, coSigner);
        vm.stopPrank();
        assertTrue(escrow.hasRole(CO_SIGNER_ROLE, successor));
        assertFalse(escrow.hasRole(CO_SIGNER_ROLE, coSigner));
        _reservedWithEvidence();
        vm.prank(successor);
        escrow.coSignRelease(CAMPAIGN, REQUEST);
    }

    function test_oneAccountNeverHoldsTwoOfPlatformGuardianAndCoSigner() public {
        vm.prank(coSigner);
        vm.expectRevert(CampaignEscrow.GuardianConflict.selector);
        escrow.grantRole(CO_SIGNER_ROLE, operator);
        vm.prank(coSigner);
        vm.expectRevert(CampaignEscrow.GuardianConflict.selector);
        escrow.grantRole(CO_SIGNER_ROLE, guardian);
        vm.prank(guardian);
        vm.expectRevert(CampaignEscrow.GuardianConflict.selector);
        escrow.grantRole(GUARDIAN_ROLE, coSigner);
        vm.prank(admin);
        vm.expectRevert(CampaignEscrow.GuardianConflict.selector);
        escrow.grantRole(OPERATOR_ROLE, coSigner);
    }

    /// Without the co-signer releases stop, but refunds never need it, so funds can always go back.
    function test_refundsNeverNeedTheCoSigner() public {
        _open();
        _donate();
        bytes32 refundId = keccak256("refund-without-co-sign");
        vm.prank(operator);
        escrow.reserveRefund(CAMPAIGN, DONATION, refundId, DONATED);
        vm.prank(approver);
        escrow.recordRefund(CAMPAIGN, refundId);
        assertEq(escrow.getCampaign(CAMPAIGN).refunded, DONATED);
    }
}
