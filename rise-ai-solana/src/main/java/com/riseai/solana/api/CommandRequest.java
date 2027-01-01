package com.riseai.solana.api;

import java.util.List;
import java.util.UUID;

/** The fields of every campaign action. Amounts are rVND base units (1 VND = 100); hashes are 0x and 64 hex digits. */
public record CommandRequest(String operationKey, String beneficiary, Long target, Long releaseDelay, List<UUID> milestoneIds,
                             List<Long> plannedAmounts, String status, UUID milestoneId, UUID donationId, UUID requestId, UUID refundId,
                             UUID evidenceId, UUID disputeId, UUID settlementId, UUID adjustmentId, String contentHash, Long amount,
                             Boolean accepted, Boolean credit, String bankReferenceHash, String disputeRoot, String milestoneSecret,
                             Integer leafIndex, List<String> proof) {
}
