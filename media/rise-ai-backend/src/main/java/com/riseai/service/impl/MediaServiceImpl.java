package com.riseai.service.impl;

import com.riseai.dto.response.MediaUploadResponse;
import com.riseai.entity.Campaign;
import com.riseai.entity.Organization;
import com.riseai.enums.Role;
import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import com.riseai.repository.CampaignRepository;
import com.riseai.repository.OrganizationRepository;
import com.riseai.security.AuthUser;
import com.riseai.service.AuditService;
import com.riseai.service.CampaignService;
import com.riseai.service.MediaService;
import com.riseai.service.MediaStorageService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MediaServiceImpl implements MediaService {
    private static final String ENTITY = "CAMPAIGN";

    private final MediaStorageService mediaStorageService;
    private final CampaignService campaignService;
    private final CampaignRepository campaignRepository;
    private final OrganizationRepository organizationRepository;
    private final AuditService auditService;

    @Override
    @Transactional
    public MediaUploadResponse uploadCoverImage(AuthUser actor, MultipartFile file, UUID campaignId, UUID organizationId) {
        AuthUser.require(actor).requireRole(Role.CAMPAIGN_CREATOR);

        if (campaignId != null) {
            Campaign campaign = campaignService.loadOwned(actor, campaignId);
            MediaUploadResponse result = mediaStorageService.storeCoverImage(file);
            campaign.setCoverImageUrl(result.url());
            campaignRepository.save(campaign);
            auditService.record(actor.id(), "CAMPAIGN_COVER_UPDATED", ENTITY, campaignId, null, null, null);
            return result;
        }

        if (organizationId != null) {
            Organization org = organizationRepository.findById(organizationId)
                    .orElseThrow(() -> new ApplicationException(ErrorCode.RESOURCE_NOT_FOUND, "Organization not found"));
            if (!actor.is(org.getCreatedBy())) {
                throw new ApplicationException(ErrorCode.ACCESS_DENIED, "You do not own this organization");
            }
        }

        return mediaStorageService.storeCoverImage(file);
    }

    @Override
    public Resource loadCoverImage(String filename) {
        return mediaStorageService.loadAsResource(filename);
    }
}
