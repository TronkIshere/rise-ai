package com.riseai.dto.request;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record MilestoneImageChange(@NotNull Action action, UUID uploadId, UUID expectedImageId) {
    public enum Action { SET, REMOVE }
}
