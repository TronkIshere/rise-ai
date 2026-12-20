package com.riseai.dto.response;

import java.time.Instant;
import java.util.UUID;

public record MilestoneImageUpload(UUID uploadId, Instant expiresAt, int width, int height) {}
