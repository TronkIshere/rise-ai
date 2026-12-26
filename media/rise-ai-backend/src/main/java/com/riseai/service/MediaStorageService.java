package com.riseai.service;

import com.riseai.dto.response.MediaUploadResponse;
import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

public interface MediaStorageService {
    MediaUploadResponse storeCoverImage(MultipartFile file);
    Resource loadAsResource(String filename);
}
