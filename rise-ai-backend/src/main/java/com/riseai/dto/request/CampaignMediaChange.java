package com.riseai.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;

public record CampaignMediaChange(Long expectedVersion,
        @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.ALWAYS)
        @io.swagger.v3.oas.annotations.media.Schema(nullable = true, description = "Send null to remove the cover")
        @JsonProperty(required = true) Ref cover,
        @NotNull @Size(max = 10) List<@NotNull Ref> gallery) {
    @io.swagger.v3.oas.annotations.media.Schema(name = "CampaignMediaRef")
    public record Ref(UUID mediaId, UUID uploadId) {}

    // Jackson record creators normally treat a missing component exactly like explicit null.
    public static final class OptionalChange extends com.fasterxml.jackson.databind.JsonDeserializer<CampaignMediaChange> {
        @Override
        public CampaignMediaChange deserialize(com.fasterxml.jackson.core.JsonParser parser,
                com.fasterxml.jackson.databind.DeserializationContext context) throws java.io.IOException {
            return context.readValue(parser, CampaignMediaChange.class);
        }

        @Override
        public CampaignMediaChange getNullValue(com.fasterxml.jackson.databind.DeserializationContext context)
                throws com.fasterxml.jackson.databind.JsonMappingException {
            return context.reportInputMismatch(CampaignMediaChange.class,"Omit mediaChange to keep existing images");
        }

        @Override
        public CampaignMediaChange getAbsentValue(com.fasterxml.jackson.databind.DeserializationContext context) {
            return null;
        }
    }
}
