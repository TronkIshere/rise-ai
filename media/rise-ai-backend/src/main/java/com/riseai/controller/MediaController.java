package com.riseai.controller;

import com.riseai.dto.response.MediaUploadResponse;
import com.riseai.dto.response.ResponseAPI;
import com.riseai.security.AuthUser;
import com.riseai.service.MediaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/media")
@RequiredArgsConstructor
@Tag(name = "Media")
public class MediaController {
    private final MediaService mediaService;

    @PostMapping(value = "/campaign-cover", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.OK)
    @PreAuthorize("hasRole('CAMPAIGN_CREATOR')")
    @Operation(summary = "Upload a cover image for a campaign")
    public ResponseAPI<MediaUploadResponse> uploadCoverImage(
            @AuthenticationPrincipal AuthUser actor,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "campaignId", required = false) UUID campaignId,
            @RequestParam(value = "organizationId", required = false) UUID organizationId
    ) {
        return ResponseAPI.ok(mediaService.uploadCoverImage(actor, file, campaignId, organizationId));
    }

    @GetMapping("/covers/{filename}")
    @Operation(summary = "Get a stored campaign cover image")
    public ResponseEntity<Resource> getCoverImage(@PathVariable String filename) {
        Resource resource = mediaService.loadCoverImage(filename);
        String contentType = filename.toLowerCase().endsWith(".png") ? MediaType.IMAGE_PNG_VALUE : MediaType.IMAGE_JPEG_VALUE;
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(contentType))
                .header(HttpHeaders.CACHE_CONTROL, "public, max-age=86400")
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                .body(resource);
    }
}
