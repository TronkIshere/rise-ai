package com.riseai.service.impl;

import com.riseai.dto.response.MilestoneImageUpload;
import com.riseai.entity.Campaign;
import com.riseai.enums.CampaignStatus;
import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import com.riseai.repository.MilestoneImageStore;
import com.riseai.repository.MilestoneRepository;
import com.riseai.security.AuthUser;
import com.riseai.service.AuditService;
import com.riseai.service.CampaignService;
import com.riseai.service.MilestoneImages;
import com.riseai.util.MilestoneImageCodec;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MilestoneImagesImpl implements MilestoneImages {
    private final MilestoneImageStore store;
    private final com.riseai.repository.ImageQuota quota;
    private final MilestoneRepository milestones;
    private final CampaignService campaigns;
    private final MilestoneImageCodec codec;
    private final AuditService audit;

    static byte[] digest(byte[] bytes) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(bytes);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    static void editable(Campaign campaign) {
        if (campaign.getCampaignStatus() != CampaignStatus.DRAFT && campaign.getCampaignStatus() != CampaignStatus.REJECTED)
            throw new ApplicationException(ErrorCode.INVALID_STATE_TRANSITION, "Campaign must be DRAFT or REJECTED");
    }

    @Override
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public MilestoneImageUpload upload(AuthUser actor, UUID campaign, byte[] input, String type, String key) {
        campaigns.lock(campaign);
        editable(campaigns.loadOwned(actor, campaign));
        byte[] hash = digest(input);
        UUID replay = store.replay(campaign, actor.id(), "UPLOAD", key, hash);
        if (replay != null) {
            var image = store.find(campaign, actor.id(), replay);
            if (!image.expiresAt().isAfter(Instant.now())) throw new ApplicationException(ErrorCode.IMAGE_EXPIRED);
            return new MilestoneImageUpload(replay, image.expiresAt(), image.width(), image.height());
        }
        var encoded = codec.encode(input, type);
        quota.reserve(actor.id(), encoded.bytes().length);
        var image = new MilestoneImageStore.Image(UUID.randomUUID(), encoded.width(), encoded.height(),
                "TEMP", Instant.now().truncatedTo(ChronoUnit.MICROS).plus(24, ChronoUnit.HOURS));
        store.insert(campaign, actor.id(), image, encoded.bytes());
        store.remember(campaign, actor.id(), "UPLOAD", key, hash, image.id());
        audit.record(actor.id(), "MILESTONE_IMAGE_UPLOADED", "CAMPAIGN", campaign, null, null,
                AuditService.meta("imageId", image.id()));
        return new MilestoneImageUpload(image.id(), image.expiresAt(), image.width(), image.height());
    }

    @Override
    @Transactional(readOnly = true)
    public byte[] read(AuthUser actor, UUID milestoneId, UUID imageId) {
        var milestone = milestones.findById(milestoneId).orElseThrow(() -> ApplicationException.notFound("Milestone"));
        campaigns.loadVisible(milestone.getCampaignId(), actor);
        return store.read(milestoneId, imageId);
    }

    @Override
    @Transactional
    public int purge() {
        return store.purge();
    }
}
