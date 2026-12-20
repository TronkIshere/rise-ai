package com.riseai.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.riseai.dto.request.CampaignMediaChange;
import com.riseai.dto.request.CampaignMediaChange.Ref;
import com.riseai.dto.request.CampaignRequest;
import com.riseai.dto.request.LoginRequest;
import com.riseai.dto.response.CampaignMedia.Item;
import com.riseai.enums.Role;
import com.riseai.exception.ApplicationException;
import com.riseai.security.AuthUser;
import com.riseai.service.AuthService;
import com.riseai.service.MilestoneImages;
import com.riseai.support.AbstractMySqlIntegrationTest;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.*;
import java.util.concurrent.*;

import static com.riseai.exception.ErrorCode.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class CampaignMediaIntegrationTest extends AbstractMySqlIntegrationTest {
    static final String UPLOADS = "/api/v1/campaign-media/uploads";
    static final String CAMPAIGNS = "/api/v1/campaigns";
    @Autowired AuthService auth;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    @Autowired MilestoneImages images;
    AuthUser owner, admin;
    CampaignRequest form;
    byte[] png;

    @BeforeEach
    void setup() throws Exception {
        owner = user(Role.CAMPAIGN_CREATOR);
        admin = user(Role.ADMIN);
        form = campaignRequest(verifiedOrganization(owner,admin),1000000);
        var out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(48,24,BufferedImage.TYPE_INT_ARGB),"png",out);
        png = out.toByteArray();
    }

    String bearer() {
        return "Bearer " + auth.login(new LoginRequest(owner.email(),PASSWORD)).accessToken();
    }

    UUID upload(UUID target) {
        return campaignService.uploadMedia(owner,target,png,"image/png",null).uploadId();
    }

    Ref temp(UUID id) { return new Ref(null,id); }
    Ref saved(UUID id) { return new Ref(id,null); }

    CampaignRequest change(Long version, Ref cover, Ref... gallery) {
        ObjectNode body = mapper.valueToTree(form);
        body.set("mediaChange",mapper.valueToTree(new CampaignMediaChange(version,cover,List.of(gallery))));
        return mapper.convertValue(body,CampaignRequest.class);
    }

    @Test
    void httpDraftAndPublicVisibility() throws Exception {
        String token = bearer();
        var file = new MockMultipartFile("file","a.png","image/png",png);
        mvc.perform(multipart(UPLOADS).file(file)).andExpect(status().isUnauthorized());
        mvc.perform(multipart(UPLOADS).file(file).file(file).header("Authorization",token)).andExpect(status().isBadRequest());
        var json = mvc.perform(multipart(UPLOADS).file(file).header("Authorization",token).header("Idempotency-Key","one"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.bytes").isNumber())
                .andExpect(jsonPath("$.data.url").doesNotExist()).andReturn().getResponse().getContentAsString();
        UUID photo = UUID.fromString(mapper.readTree(json).at("/data/uploadId").asText());
        var body = mapper.writeValueAsBytes(change(null,temp(photo)));
        var result = mvc.perform(post(CAMPAIGNS).header("Authorization",token).header("Idempotency-Key","one")
                .contentType("application/json").content(body)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.media.cover.source").value("UPLOAD"))
                .andExpect(jsonPath("$.data.version").isNumber()).andReturn().getResponse().getContentAsString();
        UUID id = UUID.fromString(mapper.readTree(result).at("/data/id").asText());
        String path = CAMPAIGNS+"/"+id+"/media/"+photo;
        mvc.perform(get(path)).andExpect(status().isNotFound());
        mvc.perform(get(path).header("Authorization",token)).andExpect(status().isOk())
                .andExpect(content().contentType("image/webp")).andExpect(header().string("X-Content-Type-Options","nosniff"))
                .andExpect(header().string("Cache-Control",org.hamcrest.Matchers.containsString("no-store")));
        mvc.perform(delete(UPLOADS+"/"+photo).header("Authorization",token)).andExpect(status().isConflict());
        mvc.perform(multipart(UPLOADS+"?campaignId="+id).file(file).header("Authorization",token)).andExpect(status().isCreated());
        milestoneService.create(owner,id,milestoneRequest(1000000));
        campaignService.submit(owner,id);
        assertError(() -> upload(id),INVALID_STATE_TRANSITION);
        campaignService.approve(admin,id,"approved");
        campaignService.publish(owner,id);
        mvc.perform(get(path)).andExpect(status().isOk());
    }

    @Test
    void missingChangeIsSafeAndExplicitNullIsRejected() throws Exception {
        String token = bearer();
        ObjectNode body = mapper.valueToTree(form);
        mvc.perform(post(CAMPAIGNS).header("Authorization",token).contentType("application/json").content(body.toString()))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.media.cover").value(org.hamcrest.Matchers.nullValue()));
        for (String value : List.of("null","{}","{\"gallery\":[]}","{\"cover\":null}")) {
            body.set("mediaChange",mapper.readTree(value));
            mvc.perform(post(CAMPAIGNS).header("Authorization",token).contentType("application/json").content(body.toString()))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void retryAndWrongScope() {
        var file = campaignService.uploadMedia(owner,null,png,"image/png","u1");
        assertThat(campaignService.uploadMedia(owner,null,png,"image/png","u1")).isEqualTo(file);
        assertError(() -> campaignService.uploadMedia(owner,null,png,"image/jpeg","u1"),DUPLICATE_OPERATION);
        var request = change(null,temp(file.uploadId()));
        var c = campaignService.create(owner,request,"create");
        assertThat(campaignService.create(owner,request,"create").id()).isEqualTo(c.id());
        assertError(() -> campaignService.create(owner,form,"create"),DUPLICATE_OPERATION);
        UUID bound = upload(c.id());
        assertError(() -> campaignService.create(owner,change(null,temp(bound))),RESOURCE_NOT_FOUND);
        assertError(() -> campaignService.update(owner,c.id(),change(c.version(),temp(upload(null)))),RESOURCE_NOT_FOUND);
        assertError(() -> campaignService.readMedia(owner,c.id(),bound),RESOURCE_NOT_FOUND);
        assertError(() -> campaignService.cancelMedia(user(Role.CAMPAIGN_CREATOR),bound),RESOURCE_NOT_FOUND);
        assertError(() -> campaignService.uploadMedia(admin,null,png,"image/png",null),ACCESS_DENIED);
        campaignService.cancelMedia(owner,bound);
        assertError(() -> campaignService.update(owner,c.id(),change(c.version(),temp(bound))),RESOURCE_NOT_FOUND);
    }

    @Test
    void swapAndRemoveWithoutImplicitPromotion() {
        UUID a = upload(null), b = upload(null), d = upload(null);
        var c = campaignService.create(owner,change(null,temp(a),temp(b),temp(d)));
        var swap = change(c.version(),saved(b),saved(d),saved(a));
        var next = campaignService.update(owner,c.id(),swap);
        assertThat(next.version()).isGreaterThan(c.version());
        assertThat(next.media().cover().id()).isEqualTo(b);
        assertThat(next.media().gallery()).extracting(Item::id).containsExactly(d,a);
        assertError(() -> campaignService.update(owner,c.id(),swap),CONCURRENT_MODIFICATION);
        var kept = campaignService.update(owner,c.id(),form);
        assertThat(kept.media()).isEqualTo(next.media());
        var removed = campaignService.update(owner,c.id(),change(kept.version(),null,saved(a)));
        assertThat(removed.media().cover()).isNull();
        assertError(() -> campaignService.readMedia(owner,c.id(),b),RESOURCE_NOT_FOUND);
        campaignService.purgeMedia();
        assertThat(campaignService.readMedia(owner,c.id(),a)).isNotEmpty();
    }

    @Test
    void expiredSecondClaimRollsBackFirstClaimAndPreviousCover() {
        UUID a = upload(null);
        var c = campaignService.create(owner,change(null,temp(a)));
        UUID b = upload(c.id()), d = upload(c.id());
        jdbcTemplate.update("UPDATE campaign_media SET expires_at=UTC_TIMESTAMP()-INTERVAL 1 DAY WHERE id=?",d.toString());
        assertError(() -> campaignService.update(owner,c.id(),change(c.version(),temp(b),temp(d))),IMAGE_EXPIRED);
        assertThat(campaignService.readMedia(owner,c.id(),a)).isNotEmpty();
        campaignService.purgeMedia();
        assertThat(jdbcTemplate.queryForObject("SELECT COUNT(*) FROM campaign_media WHERE id=?",Integer.class,d.toString())).isZero();
        campaignService.update(owner,c.id(),change(c.version(),temp(b)));
    }

    @Test
    void invalidReferencesAndVersion() {
        var a = temp(upload(null));
        assertError(() -> campaignService.create(owner,change(null,a,a)),INVALID_REQUEST);
        assertError(() -> campaignService.create(owner,change(null,new Ref(UUID.randomUUID(),a.uploadId()))),INVALID_REQUEST);
        assertError(() -> campaignService.create(owner,change(null,saved(a.uploadId()))),INVALID_REQUEST);
        assertError(() -> campaignService.create(owner,change(0L,a)),INVALID_REQUEST);
        var c = campaignService.create(owner,change(null,null,a));
        assertError(() -> campaignService.update(owner,c.id(),change(null,null)),INVALID_REQUEST);
        assertError(() -> campaignService.update(owner,c.id(),change(c.version(),saved(UUID.randomUUID()))),RESOURCE_NOT_FOUND);
    }

    @Test
    void stableLegacyIdsAndMixedProjection() {
        ObjectNode body = mapper.valueToTree(form);
        body.put("coverImageUrl","https://example.org/a");
        body.putArray("galleryImageUrls").add("https://example.org/b");
        var legacy = mapper.convertValue(body,CampaignRequest.class);
        var c = campaignService.create(owner,legacy);
        var updated = campaignService.update(owner,c.id(),form);
        assertThat(updated.media()).isEqualTo(c.media());
        var next = campaignService.update(owner,c.id(),change(updated.version(),temp(upload(c.id())),saved(c.media().cover().id())));
        assertThat(next.coverImageUrl()).isNull();
        assertThat(next.galleryImageUrls()).containsExactly("https://example.org/a");
        assertThat(next.media().gallery().getFirst()).isEqualTo(c.media().cover());
        assertError(() -> campaignService.update(owner,c.id(),legacy),CONCURRENT_MODIFICATION);
    }

    @Test
    void fullGalleryAndSharedRollingWindow() throws Exception {
        List<Ref> refs = new ArrayList<>();
        for (int i=0;i<10;i++) refs.add(temp(upload(null)));
        var file = new MockMultipartFile("file","a.png","image/png",png);
        mvc.perform(multipart(UPLOADS).file(file).header("Authorization",bearer()))
                .andExpect(status().isTooManyRequests()).andExpect(header().exists("Retry-After"));
        jdbcTemplate.update("UPDATE image_write_window SET written_at=UTC_TIMESTAMP()-INTERVAL 61 SECOND WHERE owner_id=?",owner.id().toString());
        var c = campaignService.create(owner,change(null,temp(upload(null)),refs.toArray(Ref[]::new)));
        assertThat(c.media().gallery()).hasSize(10);
        for (int i=0;i<9;i++) images.upload(owner,c.id(),png,"image/png",null);
        assertError(() -> upload(c.id()),RATE_LIMITED);
    }

    @Test
    void twoWritersOnlyOneWins() throws Exception {
        var c = campaignService.create(owner,form);
        var barrier = new CyclicBarrier(2);
        var edits = List.of(change(c.version(),temp(upload(c.id()))),change(c.version(),temp(upload(c.id()))));
        try (var workers = Executors.newFixedThreadPool(2)) {
            var results = edits.stream().map(edit -> workers.submit(() -> {
                barrier.await(10,TimeUnit.SECONDS);
                try {
                    campaignService.update(owner,c.id(),edit);
                    return "OK";
                } catch (ApplicationException e) {
                    return e.getErrorCode().name();
                }
            })).toList();
            assertThat(List.of(results.get(0).get(),results.get(1).get()))
                    .containsExactlyInAnyOrder("OK","CONCURRENT_MODIFICATION");
        }
    }

    @Test
    void rejectedCampaignCanReuseItsPendingUpload() {
        var c = campaignService.create(owner,form);
        var photo = upload(c.id());
        milestoneService.create(owner,c.id(),milestoneRequest(1000000));
        campaignService.submit(owner,c.id());
        assertError(() -> campaignService.update(owner,c.id(),change(c.version(),temp(photo))),INVALID_STATE_TRANSITION);
        campaignService.reject(admin,c.id(),"Please clarify");
        var current = campaignService.get(owner,c.id());
        var next = campaignService.update(owner,c.id(),change(current.version(),temp(photo)));
        assertThat(campaignService.getBySlug(owner,next.slug()).media()).isEqualTo(next.media());
        var card = campaignService.mine(owner,org.springframework.data.domain.PageRequest.of(0,10)).getContent().getFirst();
        assertThat(card.media().cover().id()).isEqualTo(photo);
        assertThat(card.media().gallery()).isNull();
    }

    @Test
    void crossOwnerFilesAndCrossCampaignFilesArePrivate() {
        var stranger = user(Role.CAMPAIGN_CREATOR);
        var other = campaignService.uploadMedia(stranger,null,png,"image/png",null);
        assertError(() -> campaignService.create(owner,change(null,temp(other.uploadId()))),RESOURCE_NOT_FOUND);
        UUID photo = upload(null);
        var c = campaignService.create(owner,change(null,temp(photo)));
        var second = campaignService.create(owner,form);
        assertError(() -> campaignService.readMedia(stranger,c.id(),photo),RESOURCE_NOT_FOUND);
        assertError(() -> campaignService.readMedia(owner,second.id(),photo),RESOURCE_NOT_FOUND);
        assertError(() -> campaignService.update(owner,second.id(),change(second.version(),saved(photo))),RESOURCE_NOT_FOUND);
        UUID bound = upload(c.id());
        assertError(() -> campaignService.update(owner,second.id(),change(second.version(),temp(bound))),RESOURCE_NOT_FOUND);
    }

    @Test
    void storageLimitIsSeparateFromWindowAndCodecErrors() {
        assertError(() -> campaignService.uploadMedia(owner,null,png,"image/jpeg",null),UNSUPPORTED_IMAGE);
        assertError(() -> campaignService.uploadMedia(owner,null,new byte[5*1024*1024+1],"image/png",null),REQUEST_TOO_LARGE);
        assertError(() -> campaignService.uploadMedia(owner,null,new byte[5],"image/png",null),INVALID_IMAGE);
        var c = campaignService.create(owner,form);
        var image = images.upload(owner,c.id(),png,"image/png",null);
        jdbcTemplate.update("UPDATE milestone_image SET byte_count=104857600 WHERE id=?", image.uploadId().toString());
        assertError(() -> upload(null),IMAGE_QUOTA_EXCEEDED);
    }

    @Test
    void simultaneousCreateRetriesReturnOneCampaign() throws Exception {
        var request = change(null,temp(upload(null)));
        var barrier = new CyclicBarrier(2);
        try (var workers = Executors.newFixedThreadPool(2)) {
            Callable<UUID> create = () -> {
                barrier.await(10,TimeUnit.SECONDS);
                return campaignService.create(owner,request,"same").id();
            };
            var a = workers.submit(create);
            var b = workers.submit(create);
            assertThat(a.get()).isEqualTo(b.get());
        }
    }

    @Test
    void httpReplaceClearAndCancel() throws Exception {
        String token = bearer();
        var c = campaignService.create(owner,form);
        UUID cancelled = upload(c.id());
        mvc.perform(delete(UPLOADS+"/"+cancelled).header("Authorization",token)).andExpect(status().isNoContent());
        UUID photo = upload(c.id());
        var request = mapper.writeValueAsBytes(change(c.version(),temp(photo)));
        String endpoint = CAMPAIGNS+"/"+c.id();
        var response = mvc.perform(put(endpoint).header("Authorization",token).contentType("application/json").content(request))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.media.cover.id").value(photo.toString()))
                .andReturn().getResponse().getContentAsString();
        mvc.perform(put(endpoint).header("Authorization",token).contentType("application/json").content(request))
                .andExpect(status().isConflict());
        long version = mapper.readTree(response).at("/data/version").asLong();
        mvc.perform(put(endpoint).header("Authorization",token).contentType("application/json")
                        .content(mapper.writeValueAsBytes(change(version,null))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.data.media.cover").value(org.hamcrest.Matchers.nullValue()));
        mvc.perform(get(endpoint+"/media/"+photo).header("Authorization",token)).andExpect(status().isNotFound());
    }
}
