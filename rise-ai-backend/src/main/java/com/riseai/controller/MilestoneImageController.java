package com.riseai.controller;

import com.riseai.dto.response.MilestoneImageUpload;
import com.riseai.dto.response.ResponseAPI;
import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import com.riseai.security.AuthUser;
import com.riseai.service.MilestoneImages;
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
public class MilestoneImageController {
    private final MilestoneImages images;

    @PostMapping(value = "/campaigns/{campaignId}/milestone-images", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('CAMPAIGN_CREATOR')")
    @ResponseStatus(HttpStatus.CREATED)
    public ResponseAPI<MilestoneImageUpload> uploadMilestoneImage(
            @AuthenticationPrincipal AuthUser actor, @PathVariable UUID campaignId,
            @RequestPart("file") MultipartFile file, MultipartHttpServletRequest request,
            @RequestHeader(name = "Idempotency-Key", required = false) String key) {
        if (file.isEmpty() || request.getMultiFileMap().size() != 1 || request.getFiles("file").size() != 1
                || !request.getParameterMap().isEmpty()) throw new ApplicationException(ErrorCode.INVALID_REQUEST);
        try {
            return ResponseAPI.created(images.upload(actor, campaignId, file.getBytes(), file.getContentType(), key));
        } catch (IOException e) {
            throw new ApplicationException(ErrorCode.IMAGE_UNAVAILABLE);
        }
    }

    @io.swagger.v3.oas.annotations.responses.ApiResponse(responseCode = "200", description = "Static WebP",
            content = @io.swagger.v3.oas.annotations.media.Content(mediaType = "image/webp",
                    schema = @io.swagger.v3.oas.annotations.media.Schema(type = "string", format = "binary")))
    @GetMapping(value = "/milestones/{id}/image/{imageId}", produces = "image/webp")
    public ResponseEntity<byte[]> readMilestoneImage(@AuthenticationPrincipal AuthUser actor,
                                                     @PathVariable UUID id, @PathVariable UUID imageId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore().cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaType.parseMediaType("image/webp")).body(images.read(actor, id, imageId));
    }
}
