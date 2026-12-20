package com.riseai.dto.response;

import com.riseai.entity.Milestone;
import com.riseai.enums.MilestoneStatus;
import com.riseai.util.Money;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public record MilestoneResponse(UUID id, UUID campaignId, String title, String description, Integer sequenceNumber,
                                BigDecimal plannedAmount, BigDecimal reservedAmount, BigDecimal releasedAmount,
                                BigDecimal remainingAmount, BigDecimal releasedPercent, Instant startAt, Instant dueAt,
                                String releaseConditions, String expectedDeliverables, MilestoneStatus milestoneStatus,
                                Instant submittedAt, Instant reviewedAt, Instant completedAt, Instant createdAt, Long evidenceCount,
                                @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.ALWAYS)
                                @io.swagger.v3.oas.annotations.media.Schema(nullable = true)
                                Image image) {
    public record Image(UUID id, int width, int height) {}

    public static MilestoneResponse from(Milestone m, Long evidenceCount) {
        return new MilestoneResponse(m.getId(), m.getCampaignId(), m.getTitle(), m.getDescription(), m.getSequenceNumber(),
                m.getPlannedAmount(), m.getReservedAmount(), m.getReleasedAmount(), m.remainingAmount(),
                Money.percent(m.getReleasedAmount(), m.getPlannedAmount()), m.getStartAt(), m.getDueAt(), m.getReleaseConditions(),
                m.getExpectedDeliverables(), m.getMilestoneStatus(), m.getSubmittedAt(), m.getReviewedAt(), m.getCompletedAt(),
                m.getCreatedAt(), evidenceCount, m.getImageId() == null ? null :
                new Image(m.getImageId(), m.getImageWidth(), m.getImageHeight()));
    }
}
