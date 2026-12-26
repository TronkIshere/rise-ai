package com.riseai.service;

import com.riseai.dto.response.MediaUploadResponse;
import com.riseai.security.AuthUser;
import org.springframework.core.io.Resource;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

public interface MediaService {
    MediaUploadResponse uploadCoverImage(AuthUser actor, MultipartFile file, UUID campaignId, UUID organizationId);
    Resource loadCoverImage(String filename);
}
