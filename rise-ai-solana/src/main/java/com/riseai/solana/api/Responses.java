package com.riseai.solana.api;

import java.util.UUID;

/** Wire types. Amounts are rVND base units (1 VND = 100), times are epoch seconds, and all money is simulated. */
public final class Responses {

    private Responses() {
    }

    public record Config(String cluster, String programId, String programVersion, String mint, String vault, boolean paused,
                         boolean signersAvailable, String operatorAddress, String approverAddress, String guardianAddress,
                         String coSignerAddress, long guardianHoldMaxSeconds) {
    }

    public record Campaign(UUID campaignId, String address, String status, String beneficiary, long releaseDelay, long confirmed,
                           long available, long reserved, long refundReserved, long disbursed, long refunded, long adjustmentCredits,
                           long adjustmentDebits) {
    }

    public record Milestone(UUID campaignId, UUID milestoneId, long planned, long reserved, long released, int openDisputes,
                            int openDonorDisputes, int openHolds, int acceptedEvidence) {
    }

    /** {@code status} is NONE while the chain has no reservation for the request. */
    public record Reservation(UUID campaignId, UUID requestId, String status, UUID milestoneId, Long amount, Long releaseAt, String coSigner,
                              Long coSignedAt) {
    }

    public record Payout(UUID campaignId, UUID requestId, boolean recorded, String bankReferenceHash, Long recordedAt, Long confirmedAt) {
    }

    public record DonorDispute(UUID campaignId, UUID donationId, UUID milestoneId, boolean exists, boolean open, Long openedAt, Long expiresAt,
                               long observedAt) {
    }

    /** A positive {@code gap} means the bank held less than the escrow at attestation time. */
    public record Reserves(String programId, long currentHeld, boolean attested, Long period, Long attestedAt, String attester,
                           Long bankBalance, Long heldAtAttestation, Long gap, String statementHash) {
    }

    public record Anchor(String kind, String address, long count, String root, Long recordCount, Long anchoredAt) {
    }

    public record Transaction(String operationKey, String state, String signature, Long slot, String error, String signerRole) {
    }
}
