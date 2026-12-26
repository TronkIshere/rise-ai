package com.riseai.dto.response;

public record MediaUploadResponse(
        String url,
        String filename,
        String originalFilename,
        long size,
        String mimeType
) {}
