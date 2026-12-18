package com.riseai.dto.response;

import com.riseai.enums.ChainCommandStatus;

import java.time.Instant;
import java.util.UUID;

/** Current contract state and, independently, the platform's optional relay attempt. */
public record DonorChainDisputeResponse(UUID donationId, UUID milestoneId, Status status, Instant openedAt,
                                        Instant expiresAt, Instant observedAt, ChainCommandStatus relayStatus,
                                        String relayTxHash) {
    public enum Status { UNCONFIRMED, OPEN, EXPIRED_OPEN, CLOSED, UNVERIFIABLE }
}
