// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {StdInvariant} from "forge-std/StdInvariant.sol";
import {CampaignEscrow} from "../src/CampaignEscrow.sol";
import {RiseVND} from "../src/RiseVND.sol";

/// Random sequences of every operation, including time travel and refused calls. Reverts are expected and ignored.
contract CampaignEscrowHandler is Test {
    uint256 internal constant COUNT = 3;
    uint256 internal constant PLANNED = 1_000_000;

    CampaignEscrow public escrow;
    address public operator;
    address public approver;
    address public beneficiary;
    address public guardian;

    uint256 internal nonce;
    bytes32[] public requests;
    bytes32[] public refunds;
    bytes32[] public disputes;
    bytes32[] public donations;
    bytes32[] public holds;
    uint256 public refundReservationsMade;
    /// Releases that executed while their milestone had an open guardian hold. Must stay zero.
    uint256 public releasesDuringHold;
    /// Releases that executed while their milestone had an open donor dispute. Must stay zero.
    uint256 public releasesDuringDonorDispute;
    /// Donor disputes closed before expiry by someone other than the guardian. Must stay zero.
    uint256 public earlyClosesByNonGuardian;
    mapping(bytes32 donationId => bytes32 campaignId) public donationCampaign;
    mapping(bytes32 requestId => bytes32 campaignId) public requestCampaign;
    /// Releases that executed at all; shows the release invariants are actually exercised.
    uint256 public releasesExecuted;
    /// Releases that executed without the co-signer's consent. Must stay zero.
    uint256 public releasesWithoutCoSign;
    address public coSigner;

    constructor(CampaignEscrow e, address operator_, address approver_, address beneficiary_, address guardian_, address coSigner_) {
        coSigner = coSigner_;
        escrow = e;
        operator = operator_;
        approver = approver_;
        beneficiary = beneficiary_;
        guardian = guardian_;
    }

    function campaignId(uint256 i) public pure returns (bytes32) {
        return keccak256(abi.encode("campaign", i % COUNT));
    }

    function milestoneId(uint256 i) public pure returns (bytes32) {
        return keccak256(abi.encode("milestone", i % COUNT));
    }

    function _next() internal returns (bytes32) {
        nonce++;
        return keccak256(abi.encode("id", nonce));
    }

    function _secret(bytes32 donationId, bytes32 milestone) internal pure returns (bytes32) {
        return sha256(abi.encodePacked(keccak256(abi.encode("secret", donationId)), milestone));
    }

    function _leaves(bytes32 donationId) internal pure returns (bytes32[] memory leaves) {
        leaves = new bytes32[](COUNT);
        for (uint256 m = 0; m < COUNT; m++) {
            bytes32 milestone = milestoneId(m);
            leaves[m] = sha256(abi.encodePacked(milestone, sha256(abi.encodePacked(_secret(donationId, milestone)))));
        }
    }

    function contribute(uint256 c, uint256 amount) external {
        amount = bound(amount, 1, PLANNED);
        bytes32 id = _next();
        donations.push(id);
        donationCampaign[id] = campaignId(c);
        bytes32 root = sha256(abi.encodePacked(_leaves(id)));
        vm.prank(operator);
        escrow.recordContribution(campaignId(c), id, amount, root);
    }

    function donorDispute(uint256 d, uint256 m) external {
        if (donations.length == 0) return;
        bytes32 donation = donations[d % donations.length];
        bytes32 milestone = milestoneId(m);
        bytes32 secret = _secret(donation, milestone);
        bytes32[] memory leaves = _leaves(donation);
        escrow.openDonorDispute(donationCampaign[donation], donation, milestone, secret, leaves);
    }

    function closeDonorDispute(uint256 d, uint256 m, uint256 who) external {
        if (donations.length == 0) return;
        bytes32 donation = donations[d % donations.length];
        bytes32 c = donationCampaign[donation];
        bytes32 id = escrow.donorDisputeId(donation, milestoneId(m));
        uint64 expiresAt = escrow.getDonorDispute(c, id).openedAt + escrow.DONOR_DISPUTE_MAX();
        address[4] memory actors = [operator, approver, guardian, address(this)];
        address actor = actors[who % actors.length];
        vm.prank(actor);
        escrow.closeDonorDispute(c, id);
        if (actor != guardian && block.timestamp < expiresAt) earlyClosesByNonGuardian++;
    }

    function reserve(uint256 c, uint256 m, uint256 amount) external {
        amount = bound(amount, 1, PLANNED);
        bytes32 id = _next();
        requests.push(id);
        requestCampaign[id] = campaignId(c);
        vm.prank(operator);
        escrow.reserve(campaignId(c), milestoneId(m), id, amount);
    }

    // Each request is driven against its own campaign, so reserve -> co-sign -> queue -> execute chains are reachable.
    function _request(uint256 r) internal view returns (bytes32 campaign, bytes32 request) {
        request = requests[r % requests.length];
        campaign = requestCampaign[request];
    }

    function cancel(uint256 r) external {
        if (requests.length == 0) return;
        (bytes32 campaign, bytes32 request) = _request(r);
        vm.prank(operator);
        escrow.cancelReservation(campaign, request);
    }

    function coSign(uint256 r) external {
        if (requests.length == 0) return;
        (bytes32 campaign, bytes32 request) = _request(r);
        vm.prank(coSigner);
        escrow.coSignRelease(campaign, request);
    }

    function queue(uint256 r) external {
        if (requests.length == 0) return;
        (bytes32 campaign, bytes32 request) = _request(r);
        vm.prank(approver);
        escrow.queueRelease(campaign, request);
    }

    function execute(uint256 r) external {
        if (requests.length == 0) return;
        (bytes32 campaign, bytes32 request) = _request(r);
        bytes32 milestone = escrow.getReservation(campaign, request).milestoneId;
        bool held = escrow.openHoldCount(campaign, milestone) != 0;
        bool disputed = escrow.openDonorDisputeCount(campaign, milestone) != 0;
        escrow.executeRelease(campaign, request);
        releasesExecuted++;
        if (escrow.getCoSign(campaign, request).coSignedAt == 0) releasesWithoutCoSign++;
        if (held) releasesDuringHold++;
        if (disputed) releasesDuringDonorDispute++;
    }

    function placeHold(uint256 c, uint256 m) external {
        bytes32 id = _next();
        holds.push(id);
        vm.prank(guardian);
        escrow.placeHold(campaignId(c), milestoneId(m), id, keccak256("reason"));
    }

    function liftHold(uint256 c, uint256 h, bool asOperator) external {
        if (holds.length == 0) return;
        vm.prank(asOperator ? operator : guardian);
        escrow.liftHold(campaignId(c), holds[h % holds.length]);
    }

    function dispute(uint256 c, uint256 m) external {
        bytes32 id = _next();
        disputes.push(id);
        vm.prank(operator);
        escrow.openDispute(campaignId(c), milestoneId(m), id);
    }

    function closeDispute(uint256 c, uint256 d) external {
        if (disputes.length == 0) return;
        vm.prank(operator);
        escrow.closeDispute(campaignId(c), disputes[d % disputes.length]);
    }

    function reserveRefund(uint256 c, uint256 d, uint256 amount) external {
        if (donations.length == 0) return;
        amount = bound(amount, 1, PLANNED);
        bytes32 id = _next();
        refunds.push(id);
        vm.prank(operator);
        escrow.reserveRefund(campaignId(c), donations[d % donations.length], id, amount);
    }

    function releaseRefund(uint256 c, uint256 r) external {
        if (refunds.length == 0) return;
        vm.prank(operator);
        escrow.releaseRefundReservation(campaignId(c), refunds[r % refunds.length]);
    }

    function recordRefund(uint256 c, uint256 r) external {
        if (refunds.length == 0) return;
        vm.prank(approver);
        escrow.recordRefund(campaignId(c), refunds[r % refunds.length]);
    }

    function settle(uint256 c, uint256 d, uint256 amount) external {
        if (donations.length == 0) return;
        amount = bound(amount, 1, PLANNED);
        vm.prank(approver);
        escrow.recordSettlementRefund(campaignId(c), _next(), donations[d % donations.length], amount);
    }

    function adjust(uint256 c, bool credit, uint256 amount) external {
        amount = bound(amount, 1, PLANNED);
        vm.prank(approver);
        escrow.recordAdjustment(campaignId(c), _next(), credit, amount);
    }

    function changeStatus(uint256 c, uint8 next) external {
        vm.prank(operator);
        escrow.changeStatus(campaignId(c), CampaignEscrow.EscrowStatus(bound(next, 1, 3)));
    }

    function warp(uint256 seconds_) external {
        vm.warp(block.timestamp + bound(seconds_, 1, 2 days));
    }
}

contract CampaignEscrowInvariantTest is StdInvariant, Test {
    uint256 internal constant COUNT = 3;
    uint256 internal constant SUPPLY = 1_000_000_000_000;

    RiseVND internal token;
    CampaignEscrow internal escrow;
    CampaignEscrowHandler internal handler;

    address internal treasury = makeAddr("treasury");
    address internal operator = makeAddr("operator");
    address internal approver = makeAddr("approver");
    address internal beneficiary = makeAddr("beneficiary");
    address internal guardian = makeAddr("guardian");
    address internal coSigner = makeAddr("coSigner");

    function setUp() public {
        token = new RiseVND(address(this));
        escrow = new CampaignEscrow(address(this), token, treasury, 1 hours, guardian, coSigner);
        escrow.grantRole(escrow.OPERATOR_ROLE(), operator);
        escrow.grantRole(escrow.APPROVER_ROLE(), approver);
        token.mint(treasury, SUPPLY);
        vm.prank(treasury);
        token.approve(address(escrow), type(uint256).max);

        handler = new CampaignEscrowHandler(escrow, operator, approver, beneficiary, guardian, coSigner);

        bytes32[] memory ids = new bytes32[](COUNT);
        uint256[] memory planned = new uint256[](COUNT);
        for (uint256 m = 0; m < COUNT; m++) {
            ids[m] = handler.milestoneId(m);
            planned[m] = 1_000_000;
        }
        for (uint256 c = 0; c < COUNT; c++) {
            bytes32 id = handler.campaignId(c);
            vm.startPrank(operator);
            escrow.openCampaign(id, beneficiary, 3_000_000, 1 hours, ids, planned);
            for (uint256 m = 0; m < COUNT; m++) {
                bytes32 evidenceId = keccak256(abi.encode("evidence", c, m));
                escrow.anchorEvidence(id, ids[m], evidenceId, keccak256(abi.encode("hash", c, m)));
                escrow.decideEvidence(id, evidenceId, true);
            }
            vm.stopPrank();
        }
        targetContract(address(handler));
    }

    function invariant_balanceIdentityHoldsForEveryCampaign() public view {
        for (uint256 c = 0; c < COUNT; c++) {
            CampaignEscrow.Campaign memory x = escrow.getCampaign(handler.campaignId(c));
            assertEq(
                x.confirmed + x.adjustmentCredits,
                x.available + x.reserved + x.refundReserved + x.disbursed + x.refunded + x.adjustmentDebits
            );
        }
    }

    function invariant_contractHoldsExactlyTheSumOfCampaignBalances() public view {
        uint256 sum;
        for (uint256 c = 0; c < COUNT; c++) {
            sum += escrow.heldBalance(handler.campaignId(c));
        }
        assertEq(sum, escrow.totalHeld());
        assertEq(token.balanceOf(address(escrow)), escrow.totalHeld());
    }

    function invariant_valueIsOnlyEverInTheThreeAllowedPlaces() public view {
        assertEq(token.balanceOf(treasury) + token.balanceOf(address(escrow)) + token.balanceOf(beneficiary), SUPPLY);
    }

    function invariant_beneficiaryReceivedExactlyWhatWasDisbursed() public view {
        uint256 disbursed;
        for (uint256 c = 0; c < COUNT; c++) {
            disbursed += escrow.getCampaign(handler.campaignId(c)).disbursed;
        }
        assertEq(token.balanceOf(beneficiary), disbursed);
    }

    function invariant_noReleaseExecutesWhileAGuardianHoldIsOpen() public view {
        assertEq(handler.releasesDuringHold(), 0);
    }

    function invariant_noReleaseExecutesWhileADonorDisputeIsOpen() public view {
        assertEq(handler.releasesDuringDonorDispute(), 0);
    }

    function invariant_onlyTheGuardianClosesADonorDisputeBeforeItExpires() public view {
        assertEq(handler.earlyClosesByNonGuardian(), 0);
    }

    function invariant_noReleaseExecutesWithoutTheCoSignersConsent() public view {
        assertEq(handler.releasesWithoutCoSign(), 0);
    }

    function invariant_theGuardianNeverHoldsFundsOrAPlatformRole() public view {
        assertEq(token.balanceOf(guardian), 0);
        assertFalse(escrow.hasRole(escrow.OPERATOR_ROLE(), guardian));
        assertFalse(escrow.hasRole(escrow.APPROVER_ROLE(), guardian));
        assertTrue(escrow.hasRole(escrow.GUARDIAN_ROLE(), guardian));
    }

    function invariant_milestoneNeverExceedsPlanned() public view {
        for (uint256 c = 0; c < COUNT; c++) {
            for (uint256 m = 0; m < COUNT; m++) {
                CampaignEscrow.Milestone memory x = escrow.getMilestone(handler.campaignId(c), handler.milestoneId(m));
                assertLe(x.reserved + x.released, x.planned);
            }
        }
    }
}
