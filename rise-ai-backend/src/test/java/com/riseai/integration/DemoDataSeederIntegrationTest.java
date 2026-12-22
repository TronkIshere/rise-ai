package com.riseai.integration;

import com.riseai.configuration.DemoDataSeeder;
import com.riseai.configuration.ScheduledJobs;
import com.riseai.dto.response.ReconciliationReport;
import com.riseai.dto.response.ReconciliationRunResponse;
import com.riseai.enums.DisbursementStatus;
import com.riseai.enums.ReconciliationRunStatus;
import com.riseai.enums.ReconciliationTrigger;
import com.riseai.enums.Role;
import com.riseai.repository.CampaignRepository;
import com.riseai.repository.EscrowLedgerRepository;
import com.riseai.repository.ReconciliationRunRepository;
import com.riseai.support.AbstractMySqlIntegrationTest;
import com.riseai.util.Slugs;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.transaction.annotation.Transactional;

import java.util.EnumSet;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = {"rise.seed.enabled=true", "rise.jobs.enabled=true",
        "rise.jobs.reconciliation-cron=0 0 0 1 1 *", "rise.jobs.fundraising-close-cron=0 0 0 1 1 *"})
class DemoDataSeederIntegrationTest extends AbstractMySqlIntegrationTest {
    // Other integration tests populate the shared database before this context may start.
    @DynamicPropertySource
    static void isolatedDemoDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.hikari.jdbc-url", () -> MYSQL.getJdbcUrl()
                .replaceFirst("/" + MYSQL.getDatabaseName() + "(?=\\?|$)", "/rise_seed_simulated")
                + (MYSQL.getJdbcUrl().contains("?") ? "&" : "?") + "createDatabaseIfNotExist=true");
        registry.add("spring.datasource.hikari.username", () -> "root");
        registry.add("spring.datasource.hikari.password", MYSQL::getPassword);
    }

    @Autowired
    com.riseai.repository.OutboxEventRepository outboxEventRepository;
    @Autowired
    com.fasterxml.jackson.databind.ObjectMapper objectMapper;
    @Autowired
    DemoDataSeeder seeder;
    @Autowired
    ScheduledJobs scheduledJobs;
    @Autowired
    CampaignRepository campaignRepository;
    @Autowired
    ReconciliationRunRepository reconciliationRunRepository;
    @Autowired
    EscrowLedgerRepository ledgerRepository;

    @Test
    void seedIsCompleteConsistentAndIdempotent() {
        assertThat(userRepository.findByEmailIgnoreCase(DemoDataSeeder.ADMIN_EMAIL)).get()
                .satisfies(admin -> assertThat(admin.getRoles()).containsExactly(Role.ADMIN));
        DemoDataSeeder.CAMPAIGN_TITLES.forEach(title -> assertThat(campaignRepository.existsBySlug(Slugs.slugify(title))).isTrue());
        assertThat(disbursementRepository.countByRequestStatusIn(EnumSet.of(DisbursementStatus.RELEASED))).isGreaterThanOrEqualTo(2);

        long users = userRepository.count();
        long campaigns = campaignRepository.count();
        long ledger = ledgerRepository.count();
        seeder.seed();
        assertThat(userRepository.count()).isEqualTo(users);
        assertThat(campaignRepository.count()).isEqualTo(campaigns);
        assertThat(ledgerRepository.count()).isEqualTo(ledger);

        assertThat(escrowQueryService.reconcileAll()).allSatisfy(report -> assertThat(report.consistent()).isTrue())
                .extracting(ReconciliationReport::ledgerEntryCount).isNotEmpty();
    }

    @Test
    @Transactional
    void doesNotRecreateDemoRecordsAfterLocalEdits() {
        String slug = Slugs.slugify(DemoDataSeeder.CAMPAIGN_TITLES.get(2));
        assertThat(jdbcTemplate.update("update campaigns set slug = 'edited-demo' where slug = ?", slug)).isOne();
        assertThat(jdbcTemplate.update("update users set email = 'edited@riseai.example' where email = 'donor1@riseai.example'")).isOne();
        long entries = ledgerRepository.count();
        long events = outboxEventRepository.count();

        seeder.seed();

        assertThat(userRepository.findByEmailIgnoreCase("donor1@riseai.example")).isEmpty();
        assertThat(campaignRepository.existsBySlug(slug)).isFalse();
        assertThat(campaignRepository.existsBySlug("edited-demo")).isTrue();
        assertThat(ledgerRepository.count()).isEqualTo(entries);
        assertThat(outboxEventRepository.count()).isEqualTo(events);
    }

    @Test
    void everySeededEventConformsToTheEnvelopeSchema() throws Exception {
        java.util.List<com.riseai.entity.OutboxEvent> events = outboxEventRepository.findAll();
        assertThat(events).isNotEmpty();
        for (com.riseai.entity.OutboxEvent event : events) {
            assertThat(com.riseai.support.EventSchemaContract.validate(objectMapper.readTree(event.getEnvelope())))
                    .as(event.getEventType()).isEmpty();
        }
        assertThat(events.stream().map(com.riseai.entity.OutboxEvent::getEventType).distinct().count()).isGreaterThanOrEqualTo(15);
    }

    @Test
    void scheduledReconciliationJobFindsNoInconsistenciesOnSeededData() {
        long before = reconciliationRunRepository.count();

        scheduledJobs.reconcileEscrow();

        assertThat(reconciliationRunRepository.count()).isEqualTo(before + 1);
        ReconciliationRunResponse latest = reconciliationService.history(null, PageRequest.of(0, 1, Sort.by(Sort.Direction.DESC, "startedAt")))
                .getContent().get(0);
        assertThat(latest.triggerType()).isEqualTo(ReconciliationTrigger.SCHEDULED);
        assertThat(latest.runStatus()).isEqualTo(ReconciliationRunStatus.CONSISTENT);
        assertThat(latest.inconsistentAccounts()).isZero();
        assertThat(latest.accountsChecked()).isGreaterThanOrEqualTo(4);
        assertThat(latest.findings()).isEmpty();
    }
}
