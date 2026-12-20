package com.riseai.controller;

import com.riseai.dto.response.CampaignMedia;
import com.riseai.dto.response.ResponseAPI;
import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import com.riseai.security.AuthUser;
import com.riseai.service.CampaignService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.multipart.MultipartHttpServletRequest;

import java.io.IOException;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/v1")
public class CampaignMediaController {
    private final CampaignService images;

    @io.swagger.v3.oas.annotations.Operation(description = "One static JPEG, PNG or WebP, up to 5 MiB. Omit campaignId for creation. Temporary uploads expire after 24 hours.")
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "429", description = "RATE_LIMITED or IMAGE_QUOTA_EXCEEDED",
            content = @io.swagger.v3.oas.annotations.media.Content(mediaType = "application/json",
                    schema = @io.swagger.v3.oas.annotations.media.Schema(implementation = com.riseai.dto.response.ApiError.class)),
            headers = @io.swagger.v3.oas.annotations.headers.Header(name = "Retry-After", description = "Seconds to wait for RATE_LIMITED only",
                    schema = @io.swagger.v3.oas.annotations.media.Schema(type = "integer")))
    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "201", description = "Temporary upload", useReturnTypeSchema = true)
    @PostMapping(value = "/campaign-media/uploads", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('CAMPAIGN_CREATOR')")
    @ResponseStatus(HttpStatus.CREATED)
    public ResponseAPI<CampaignMedia.Upload> uploadCampaignMedia(
            @AuthenticationPrincipal AuthUser actor, @RequestParam(required = false) UUID campaignId,
            @RequestPart("file") MultipartFile file, MultipartHttpServletRequest request,
            @RequestHeader(name = "Idempotency-Key", required = false) String key) {
        boolean validQuery = campaignId == null ? request.getParameterMap().isEmpty()
                : request.getParameterMap().size() == 1 && request.getParameterValues("campaignId").length == 1
                && ("campaignId=" + campaignId).equalsIgnoreCase(request.getQueryString());
        if (!validQuery || file.isEmpty() || request.getMultiFileMap().size() != 1 || request.getFiles("file").size() != 1) {
            throw new ApplicationException(ErrorCode.INVALID_REQUEST);
        }
        try {
            return ResponseAPI.created(images.uploadMedia(actor, campaignId, file.getBytes(), file.getContentType(), key));
        } catch (IOException e) {
            throw new ApplicationException(ErrorCode.IMAGE_UNAVAILABLE);
        }
    }

    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Static WebP",
            content = @io.swagger.v3.oas.annotations.media.Content(mediaType = "image/webp",
                    schema = @io.swagger.v3.oas.annotations.media.Schema(type = "string", format = "binary")))
    @GetMapping(value = "/campaigns/{id}/media/{mediaId}", produces = "image/webp")
    public ResponseEntity<byte[]> readCampaignMedia(@AuthenticationPrincipal AuthUser actor,
                                                     @PathVariable UUID id, @PathVariable UUID mediaId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore().cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType("image/webp")).body(images.readMedia(actor, id, mediaId));
    }

    @DeleteMapping("/campaign-media/uploads/{uploadId}")
    @PreAuthorize("hasRole('CAMPAIGN_CREATOR')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancelCampaignUpload(@AuthenticationPrincipal AuthUser actor, @PathVariable UUID uploadId) {
        images.cancelMedia(actor,uploadId);
    }
}
