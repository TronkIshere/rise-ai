package com.riseai.configuration;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import org.springframework.context.annotation.Configuration;

@Configuration
@OpenAPIDefinition(
        info = @Info(title = "RISE AI Backend API", version = "1.0.0",
                description = "Core backend (Phase 1 contract, frozen in docs/api/openapi-v1.json). Escrow is an internal MySQL simulation: no real funds, payments, blockchain transactions or AI integrations."),
        security = @SecurityRequirement(name = "bearerAuth"))
@SecurityScheme(name = "bearerAuth", type = SecuritySchemeType.HTTP, scheme = "bearer", bearerFormat = "JWT")
public class OpenApiConfig {
    // OpenAPI 3.0 ignores nullable next to a bare reference. Wrap just these two properties.
    @org.springframework.context.annotation.Bean
    public org.springdoc.core.customizers.OpenApiCustomizer optionalCampaignCover() {
        return api -> {
            for (String name : java.util.List.of("CampaignMedia", "CampaignMediaChange")) {
                var model = api.getComponents().getSchemas().get(name);
                if (model == null) continue;
                Object value = model.getProperties().get("cover");
                if (value instanceof io.swagger.v3.oas.models.media.Schema<?> cover && cover.get$ref() != null) {
                    var property = new io.swagger.v3.oas.models.media.ComposedSchema();
                    property.setNullable(true);
                    property.setType("object");
                    property.addAllOfItem(cover);
                    model.addProperty("cover", property);
                }
            }
        };
    }
}
