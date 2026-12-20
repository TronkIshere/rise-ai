package com.riseai.service.impl;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.riseai.dto.request.CampaignMediaChange.Ref;
import com.riseai.dto.request.CampaignRequest;
import com.riseai.dto.response.CampaignMedia;
import com.riseai.dto.response.CampaignMedia.Item;
import com.riseai.dto.response.CampaignMedia.Source;
import com.riseai.dto.response.CampaignMedia.Upload;
import com.riseai.entity.Campaign;
import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import com.riseai.repository.CampaignMediaStore;
import com.riseai.repository.ImageQuota;
import com.riseai.service.AuditService;
import com.riseai.util.MilestoneImageCodec;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Component
@RequiredArgsConstructor
class CampaignMediaManager {
    private final CampaignMediaStore store;
    private final MilestoneImageCodec codec;
    private final ImageQuota quota;
    private final AuditService audit;
    private final ObjectMapper mapper;

    byte[] fingerprint(Object input) {
        try {
            return MilestoneImagesImpl.digest(mapper.writeValueAsBytes(input));
        } catch (JsonProcessingException e) {
            throw new ApplicationException(ErrorCode.INVALID_REQUEST);
        }
    }

    UUID replayCreate(UUID owner, String key, byte[] hash) {
        quota.lockOwner(owner);
        return store.replay(owner,"CREATE",key,hash);
    }

    Upload upload(UUID owner, UUID target, byte[] input, String type, String key) {
        byte[] hash = key == null ? null : fingerprint(Arrays.asList(target,type,MilestoneImagesImpl.digest(input)));
        quota.lockOwner(owner);
        UUID previous = store.replay(owner,"UPLOAD",key,hash);
        if (previous != null) return store.previous(owner,previous);
        var encoded = codec.encode(input,type);
        quota.reserve(owner,encoded.bytes().length);
        var result = new Upload(UUID.randomUUID(),Instant.now().truncatedTo(ChronoUnit.MICROS).plus(24,ChronoUnit.HOURS),
                encoded.width(),encoded.height(),encoded.bytes().length);
        store.insert(owner,target,result,encoded.bytes());
        store.remember(owner,"UPLOAD",key,hash,result.uploadId());
        audit.record(owner,"CAMPAIGN_MEDIA_UPLOADED","CAMPAIGN_MEDIA",result.uploadId(),null,"TEMP",
                AuditService.meta("campaignId",target));
        return result;
    }

    private static void require(boolean valid) {
        if (!valid) throw new ApplicationException(ErrorCode.INVALID_REQUEST);
    }

    void apply(Campaign c, CampaignRequest request, boolean creating) {
        var change = request.mediaChange();
        if (change == null && request.coverImageUrl()==null && request.galleryImageUrls()==null) return;
        if (change != null) {
            require(request.coverImageUrl()==null && request.galleryImageUrls()==null);
            require(creating == (change.expectedVersion()==null));
            if (!creating && !change.expectedVersion().equals(c.getVersion()))
                throw new ApplicationException(ErrorCode.CONCURRENT_MODIFICATION);
            require(change.gallery()!=null && change.gallery().size()<=10);
        }
        UUID id = c.getId();
        CampaignMedia current = store.fetch(List.of(id),true).get(id);
        List<Item> old = new ArrayList<>(current.gallery());
        if (current.cover()!=null) old.addFirst(current.cover());
        Map<UUID,Item> attached = new LinkedHashMap<>();
        old.forEach(item -> attached.put(item.id(),item));
        List<Ref> slots = new ArrayList<>();
        Map<UUID,String> added = new HashMap<>();
        if (change == null) {
            String cover = request.coverImageUrl()==null ? c.getCoverImageUrl() : request.coverImageUrl();
            if ("".equals(cover)) cover = null;
            List<String> gallery = request.galleryImageUrls()==null ? c.getGalleryImageUrls() : request.galleryImageUrls();
            if (gallery==null) gallery = List.of();
            if (Objects.equals(cover,c.getCoverImageUrl()) && Objects.equals(gallery,c.getGalleryImageUrls())) return;
            if (old.stream().anyMatch(item -> item.source()==Source.UPLOAD))
                throw new ApplicationException(ErrorCode.CONCURRENT_MODIFICATION);
            slots.add(cover==null ? null : legacy(cover,old,added));
            for (String url : gallery) slots.add(legacy(url,old,added));
        } else {
            slots.add(change.cover());
            slots.addAll(change.gallery());
        }

        Set<UUID> chosen = new LinkedHashSet<>();
        for (int i=0; i<slots.size(); i++) {
            Ref ref = slots.get(i);
            if (i==0 && ref==null) continue;
            require(ref!=null && (ref.mediaId()==null)!=(ref.uploadId()==null));
            require(chosen.add(ref.uploadId()!=null ? ref.uploadId() : ref.mediaId()));
            if (ref.mediaId()!=null && !added.containsKey(ref.mediaId())) {
                require(!creating);
                if (!attached.containsKey(ref.mediaId())) throw ApplicationException.notFound("Image");
            }
        }
        // All slots move together under the campaign lock. Any failed claim rolls back the release.
        store.release(id);
        String cover = null;
        List<String> gallery = new ArrayList<>();
        for (int i=0; i<slots.size(); i++) {
            Ref ref = slots.get(i);
            if (ref==null) continue;
            UUID image = ref.uploadId()!=null ? ref.uploadId() : ref.mediaId();
            String url = added.get(image);
            if (url!=null) store.legacy(c.getCreatorId(),id,image,i,url);
            else {
                store.place(c.getCreatorId(),id,image,i,ref.uploadId()!=null,creating);
                if (ref.mediaId()!=null) url = attached.get(image).url();
            }
            if (i==0) cover = url;
            else if (url!=null) gallery.add(url);
        }
        c.setCoverImageUrl(cover);
        c.setGalleryImageUrls(gallery);
        c.setMediaRevision(c.getMediaRevision()+1);
        audit.record(c.getCreatorId(),"CAMPAIGN_MEDIA_UPDATED","CAMPAIGN",id,null,null,
                AuditService.meta("previousIds",attached.keySet(),"mediaIds",chosen));
    }

    private Ref legacy(String url, List<Item> available, Map<UUID,String> added) {
        require(url!=null && url.length()<=500 && url.matches("https://\\S+"));
        for (var it=available.iterator(); it.hasNext();) {
            Item item = it.next();
            if (url.equals(item.url())) {
                it.remove();
                return new Ref(item.id(),null);
            }
        }
        UUID id = UUID.randomUUID();
        added.put(id,url);
        return new Ref(id,null);
    }
}
