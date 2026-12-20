package com.riseai.dto.response;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record CampaignMedia(@io.swagger.v3.oas.annotations.media.Schema(nullable = true)
                            @JsonInclude(JsonInclude.Include.ALWAYS) Item cover,
                            @JsonInclude(JsonInclude.Include.NON_NULL) List<Item> gallery) {
    public enum Source { UPLOAD, LEGACY_URL }
    @JsonInclude(JsonInclude.Include.NON_NULL)
    @io.swagger.v3.oas.annotations.media.Schema(name = "CampaignMediaItem")
    public record Item(UUID id, Source source, Integer width, Integer height, String url) {}
    @io.swagger.v3.oas.annotations.media.Schema(name = "CampaignMediaUpload")
    public record Upload(UUID uploadId, Instant expiresAt, int width, int height, int bytes) {}
}
