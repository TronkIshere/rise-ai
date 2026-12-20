package com.riseai.service;

import com.riseai.dto.response.MilestoneImageUpload;
import com.riseai.security.AuthUser;
import java.util.UUID;

public interface MilestoneImages {
    MilestoneImageUpload upload(AuthUser actor, UUID campaignId, byte[] input, String type, String key);
    byte[] read(AuthUser actor, UUID milestoneId, UUID imageId);
    int purge();
}
