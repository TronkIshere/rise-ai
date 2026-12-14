package com.riseai.dto.request;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

/**
 * A donor's on-chain dispute. milestoneSecret is derived in the donor's browser from the dispute code on their receipt and opens only
 * this milestone; leaves are the per-milestone commitments whose sha256 is the donation's disputeRoot.
 */
public record OpenChainDisputeRequest(
        @NotNull UUID milestoneId,
        @NotNull @Pattern(regexp = "0x[0-9a-fA-F]{64}") String milestoneSecret,
        @NotEmpty @Size(max = 64) List<@NotNull @Pattern(regexp = "0x[0-9a-fA-F]{64}") String> leaves) {
}
