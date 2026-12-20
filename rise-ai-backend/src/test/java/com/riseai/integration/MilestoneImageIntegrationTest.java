package com.riseai.integration;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.riseai.dto.request.LoginRequest;
import com.riseai.dto.request.MilestoneImageChange;
import com.riseai.dto.request.MilestoneRequest;
import com.riseai.enums.Role;
import com.riseai.exception.ErrorCode;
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
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.UUID;

import static com.riseai.dto.request.MilestoneImageChange.Action.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@AutoConfigureMockMvc
class MilestoneImageIntegrationTest extends AbstractMySqlIntegrationTest {
    @Autowired MilestoneImages images;
    @Autowired PlatformTransactionManager transactions;
    @Autowired AuthService auth;
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    AuthUser owner, admin;
    UUID campaign;
    byte[] png;

    @BeforeEach
    void setup() throws Exception {
        owner = user(Role.CAMPAIGN_CREATOR);
        admin = user(Role.ADMIN);
        campaign = campaignService.create(owner, campaignRequest(verifiedOrganization(owner, admin), 1000000)).id();
        var bytes = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(48, 24, BufferedImage.TYPE_INT_RGB), "png", bytes);
        png = bytes.toByteArray();
    }

    UUID upload() {
        return images.upload(owner, campaign, png, "image/png", null).uploadId();
    }

    MilestoneRequest request(UUID next, UUID old) {
        var m = milestoneRequest(1000000);
        return new MilestoneRequest(m.title(), m.description(), m.plannedAmount(), m.startAt(), m.dueAt(),
                m.releaseConditions(), m.expectedDeliverables(), new MilestoneImageChange(next == null ? REMOVE : SET, next, old));
    }

    @Test
    void multipartAndDraftRead() throws Exception {
        String url = "/api/v1/campaigns/" + campaign + "/milestone-images";
        var file = new MockMultipartFile("file", "sample.png", "image/png", png);
        String bearer = "Bearer " + auth.login(new LoginRequest(owner.email(), PASSWORD)).accessToken();
        mvc.perform(multipart(url).file(file)).andExpect(status().isUnauthorized());
        mvc.perform(multipart(url).file(file).file(file).header("Authorization", bearer)).andExpect(status().isBadRequest());
        String json = mvc.perform(multipart(url).file(file).header("Authorization", bearer))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.data.width").value(48))
                .andReturn().getResponse().getContentAsString();
        UUID photo = UUID.fromString(mapper.readTree(json).at("/data/uploadId").asText());
        var milestone = milestoneService.create(owner, campaign, request(photo, null));
        String path = "/api/v1/milestones/" + milestone.id() + "/image/" + photo;
        mvc.perform(get(path)).andExpect(status().isNotFound());
        mvc.perform(get(path).header("Authorization", bearer)).andExpect(status().isOk())
                .andExpect(content().contentType("image/webp")).andExpect(header().string("X-Content-Type-Options","nosniff"));
        assertThat(images.read(admin, milestone.id(), photo)).isNotEmpty();
        campaignService.submit(owner, campaign);
        assertError(this::upload, ErrorCode.INVALID_STATE_TRANSITION);
        assertError(() -> milestoneService.update(owner, milestone.id(), request(null, photo)), ErrorCode.INVALID_STATE_TRANSITION);
        campaignService.approve(admin, campaign, "approved");
        campaignService.publish(owner, campaign);
        mvc.perform(get(path)).andExpect(status().isOk());
    }

    @Test
    void retriesAndOptimisticReplacements() {
        var first = images.upload(owner, campaign, png, "image/png", "u1");
        assertThat(images.upload(owner, campaign, png, "image/png", "u1")).isEqualTo(first);
        UUID photo = first.uploadId();
        var create = request(photo, null);
        UUID id = milestoneService.create(owner, campaign, create, "create").id();
        assertThat(milestoneService.create(owner, campaign, create, "create").id()).isEqualTo(id);
        assertError(() -> milestoneService.create(owner, campaign, milestoneRequest(1000000), "create"), ErrorCode.DUPLICATE_OPERATION);
        assertThat(milestoneService.update(owner, id, milestoneRequest(1000000)).image().id()).isEqualTo(photo);
        UUID second = upload();
        milestoneService.update(owner, id, request(second, photo));
        assertError(() -> images.read(owner, id, photo), ErrorCode.RESOURCE_NOT_FOUND);
        assertError(() -> milestoneService.update(owner, id, request(null, photo)), ErrorCode.CONCURRENT_MODIFICATION);
        assertThat(milestoneService.list(owner, campaign).getFirst().image().id()).isEqualTo(second);
        assertThat(milestoneService.update(owner, id, request(null, second)).image()).isNull();
        assertThat(images.purge()).isGreaterThanOrEqualTo(2);
    }

    @Test
    void rollbackPreservesPriorObjectAndUpload() {
        UUID old = upload(), next = upload();
        UUID id = milestoneService.create(owner, campaign, request(old, null)).id();
        new TransactionTemplate(transactions).executeWithoutResult(tx -> {
            milestoneService.update(owner, id, request(next, old));
            tx.setRollbackOnly();
        });
        assertThat(images.read(owner, id, old)).isNotEmpty();
        assertThat(milestoneService.update(owner, id, request(next, old)).image().id()).isEqualTo(next);
    }

    @Test
    void isolationExpiryAndRenumber() {
        var stranger = user(Role.CAMPAIGN_CREATOR);
        assertError(() -> images.upload(stranger, campaign, png, "image/png", null), ErrorCode.RESOURCE_NOT_FOUND);
        assertError(() -> images.upload(admin, campaign, png, "image/png", null), ErrorCode.ACCESS_DENIED);
        UUID photo = upload();
        UUID other = campaignService.create(owner, campaignRequest(verifiedOrganization(owner, admin), 1000000)).id();
        assertError(() -> milestoneService.create(owner, other, request(photo, null)), ErrorCode.RESOURCE_NOT_FOUND);
        jdbcTemplate.update("UPDATE milestone_image SET expires_at=UTC_TIMESTAMP()-INTERVAL 1 DAY WHERE id=?",photo.toString());
        assertError(() -> milestoneService.create(owner, campaign, request(photo, null)), ErrorCode.IMAGE_EXPIRED);
        assertThat(images.purge()).isPositive();
        UUID a = milestoneService.create(owner, campaign, milestoneRequest(500000)).id();
        UUID b = milestoneService.create(owner, campaign, milestoneRequest(500000)).id();
        UUID image = upload();
        var m = milestoneRequest(500000);
        var withPhoto = new MilestoneRequest(m.title(), null, m.plannedAmount(), m.startAt(), m.dueAt(),
                m.releaseConditions(), m.expectedDeliverables(), new MilestoneImageChange(SET, image, null));
        milestoneService.update(owner, b, withPhoto);
        assertError(() -> milestoneService.update(owner, a, withPhoto), ErrorCode.DUPLICATE_OPERATION);
        assertError(() -> images.read(owner, a, image), ErrorCode.RESOURCE_NOT_FOUND);
        milestoneService.delete(owner, a);
        assertThat(milestoneService.get(owner, b).sequenceNumber()).isOne();
        assertThat(images.read(owner, b, image)).isNotEmpty();
        milestoneService.delete(owner, b);
        assertThat(images.purge()).isPositive();
    }

    @Test
    void ownerRateLimitAndRetryDoNotConsumeExtraSlots() {
        var first = images.upload(owner, campaign, png, "image/png", "key");
        for (int i = 1; i < 10; ++i) upload();
        assertError(this::upload, ErrorCode.RATE_LIMITED);
        assertThat(images.upload(owner, campaign, png, "image/png", "key")).isEqualTo(first);
        assertError(() -> images.upload(owner, campaign, new byte[]{1}, "image/png", "key"),
                ErrorCode.DUPLICATE_OPERATION);
    }

    @Test
    void concurrentEditsOnlyAttachOneObject() throws Exception {
        UUID old = upload();
        UUID id = milestoneService.create(owner, campaign, request(old, null)).id();
        var barrier = new java.util.concurrent.CyclicBarrier(2);
        var edits = java.util.List.of(request(upload(), old), request(upload(), old));
        try (var workers = java.util.concurrent.Executors.newFixedThreadPool(2)) {
            var results = edits.stream().map(edit -> workers.submit(() -> {
                barrier.await(10, java.util.concurrent.TimeUnit.SECONDS);
                try {
                    milestoneService.update(owner, id, edit);
                    return "OK";
                } catch (com.riseai.exception.ApplicationException e) {
                    return e.getErrorCode().name();
                }
            })).toList();
            assertThat(java.util.List.of(results.get(0).get(), results.get(1).get()))
                    .containsExactlyInAnyOrder("OK", "CONCURRENT_MODIFICATION");
        }
    }
}
