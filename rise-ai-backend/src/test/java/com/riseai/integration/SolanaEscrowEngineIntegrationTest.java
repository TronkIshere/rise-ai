package com.riseai.integration;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.riseai.dto.request.CreateRefundRequest;
import com.riseai.dto.request.OpenDisputeRequest;
import com.riseai.dto.request.ResolveDisputeRequest;
import com.riseai.enums.DisbursementStatus;
import com.riseai.enums.DisputeType;
import com.riseai.enums.ResolutionOutcome;
import com.riseai.enums.Role;
import com.riseai.repository.EscrowLedgerRepository;
import com.riseai.security.AuthUser;
import com.riseai.service.impl.ChainCommandRelay;
import com.riseai.support.AbstractMySqlIntegrationTest;
import com.riseai.util.ChainValues;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Collectors;

import static org.assertj.core.api.Assertions.assertThat;

/** The solana engine against a stub gateway: the MySQL ledger, the command order, and the chain-first release. */
class SolanaEscrowEngineIntegrationTest extends AbstractMySqlIntegrationTest {
    private static final String KEY = "gateway-test-key";
    private static final String BENEFICIARY = "Beneficiary1111111111111111111111111111111";
    private static final HttpServer GATEWAY;
    private static final HttpServer PUBLIC_RPC;
    private static final List<JsonNode> RPC_CALLS = new CopyOnWriteArrayList<>();
    /** Newest first: signature to the body of its getTransaction result. */
    private static final Map<String, String> RPC_TRANSACTIONS = Collections.synchronizedMap(new LinkedHashMap<>());
    private static final String OPERATOR = "Gperator11111111111111111111111111111111111";
    private static final String APPROVER = "Approver11111111111111111111111111111111111";
    private static final String GUARDIAN = "Guardian11111111111111111111111111111111111";
    private static final String PROGRAM = "RiseEscrow111111111111111111111111111111111";
    private static final String MINT = "RiseVnd111111111111111111111111111111111111";
    private static final String SIGNATURE = "5".repeat(88);
    private static final String ANCHOR_SIGNATURE = "6".repeat(88);
    private static final List<Sent> SENT = new CopyOnWriteArrayList<>();
    private static final Map<String, String> REVERT_ACTIONS = new ConcurrentHashMap<>();
    private static final Map<String, String> KEY_TO_ACTION = new ConcurrentHashMap<>();
    private static volatile boolean down;
    private static volatile int openHolds;
    private static volatile int openDonorDisputes;
    private static volatile Long coSignedAt;
    private static final String CO_SIGNER = "CoSigner11111111111111111111111111111111111";
    private static volatile Long receiptConfirmedAt;
    private static volatile boolean reservesAttested;
    private static final String ZERO = "0x" + "0".repeat(64);
    private static final Map<String, List<String[]>> ANCHORS = new ConcurrentHashMap<>();
    private static final List<JsonNode> ANCHOR_REQUESTS = new CopyOnWriteArrayList<>();
    private static final Set<String> REVERTED_KEYS = ConcurrentHashMap.newKeySet();

    private record Sent(String campaign, String action, JsonNode body, String apiKey) {
    }

    static {
        try {
            GATEWAY = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
        ObjectMapper mapper = new ObjectMapper();
        GATEWAY.createContext("/api/v1/solana/", exchange -> {
            if (down) {
                respond(exchange, 503, "{\"error\":\"CHAIN_UNAVAILABLE\"}");
                return;
            }
            String[] path = exchange.getRequestURI().getPath().split("/");
            if ("anchors".equals(path[4])) {
                String kind = path[5];
                List<String[]> history = ANCHORS.computeIfAbsent(kind, k -> new CopyOnWriteArrayList<>());
                if ("POST".equals(exchange.getRequestMethod())) {
                    JsonNode body = mapper.readTree(exchange.getRequestBody());
                    String key = body.path("operationKey").asText();
                    String expected = history.isEmpty() ? ZERO : history.get(history.size() - 1)[0];
                    long lastCount = history.isEmpty() ? 0 : Long.parseLong(history.get(history.size() - 1)[1]);
                    ANCHOR_REQUESTS.add(body);
                    if (body.path("previousRoot").asText().equals(expected) && body.path("recordCount").asLong() >= lastCount) {
                        history.add(new String[]{body.path("root").asText(), body.path("recordCount").asText()});
                    } else {
                        REVERTED_KEYS.add(key);
                    }
                    KEY_TO_ACTION.put(key, "anchor");
                    respond(exchange, 200, "{\"state\":\"SUBMITTED\",\"signature\":\"" + ANCHOR_SIGNATURE + "\"}");
                    return;
                }
                String body = history.isEmpty()
                        ? "{\"address\":\"HistoryAnchor\",\"count\":0}"
                        : "{\"address\":\"HistoryAnchor\",\"count\":" + history.size() + ",\"root\":\"" + history.get(history.size() - 1)[0]
                        + "\",\"recordCount\":" + history.get(history.size() - 1)[1] + ",\"anchoredAt\":1700000000}";
                respond(exchange, 200, body);
                return;
            }
            if ("config".equals(path[4])) {
                respond(exchange, 200, "{\"cluster\":\"DEVNET\",\"programId\":\"" + PROGRAM + "\",\"mint\":\"" + MINT + "\",\"programVersion\":\"1.0.0\","
                        + "\"paused\":false,\"guardianAddress\":\"" + GUARDIAN + "\",\"guardianHoldMaxSeconds\":1209600,"
                        + "\"operatorAddress\":\"" + OPERATOR + "\",\"approverAddress\":\"" + APPROVER + "\",\"coSignerAddress\":\"" + CO_SIGNER + "\"}");
                return;
            }
            if ("campaigns".equals(path[4]) && "GET".equals(exchange.getRequestMethod())) {
                String kind = path.length > 6 ? path[6] : "";
                if ("milestones".equals(kind)) {
                    respond(exchange, 200, "{\"openHolds\":" + openHolds + ",\"openDonorDisputes\":" + openDonorDisputes + "}");
                } else if ("payouts".equals(kind)) {
                    respond(exchange, 200, "{\"recorded\":true,\"bankReferenceHash\":\"0xbb\",\"recordedAt\":1700000000,\"confirmedAt\":"
                            + receiptConfirmedAt + "}");
                } else {
                    respond(exchange, 200, "{\"status\":\"QUEUED\",\"releaseAt\":1900000000,\"coSignedAt\":" + coSignedAt + "}");
                }
                return;
            }
            if ("reserves".equals(path[4])) {
                respond(exchange, 200, reservesAttested
                        ? "{\"currentHeld\":500000000,\"attested\":true,\"period\":3,\"attestedAt\":1700000000,"
                        + "\"attester\":\"Guardian\",\"bankBalance\":490000000,\"heldAtAttestation\":500000000,\"gap\":10000000,"
                        + "\"statementHash\":\"0x5a\"}"
                        : "{\"currentHeld\":500000000,\"attested\":false}");
                return;
            }
            if ("transactions".equals(path[4]) && REVERTED_KEYS.contains(path[5])) {
                respond(exchange, 200, "{\"state\":\"FAILED\",\"error\":\"ReleaseNotDue\",\"signature\":\"" + SIGNATURE + "\"}");
                return;
            }
            if ("POST".equals(exchange.getRequestMethod())) {
                JsonNode body = mapper.readTree(exchange.getRequestBody());
                SENT.add(new Sent(path[5], path[7], body, exchange.getRequestHeaders().getFirst("X-Internal-Api-Key")));
                KEY_TO_ACTION.put(body.path("operationKey").asText(), path[7]);
                respond(exchange, 200, "{\"state\":\"SUBMITTED\",\"signature\":\"" + SIGNATURE + "\"}");
                return;
            }
            String action = KEY_TO_ACTION.get(path[5]);
            String state = action != null && REVERT_ACTIONS.containsKey(action) ? "FAILED" : "CONFIRMED";
            respond(exchange, 200, "{\"state\":\"" + state + "\",\"signature\":\"" + SIGNATURE + "\"}");
        });
        GATEWAY.start();
        try {
            PUBLIC_RPC = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
        PUBLIC_RPC.createContext("/", exchange -> {
            JsonNode call = mapper.readTree(exchange.getRequestBody());
            RPC_CALLS.add(call);
            if ("getTransaction".equals(call.path("method").asText())) {
                respond(exchange, 200, "{\"result\":" + RPC_TRANSACTIONS.get(call.path("params").path(0).asText()) + "}");
            } else if (call.path("params").path(1).has("before")) {
                respond(exchange, 503, "{}");
            } else {
                respond(exchange, 200, "{\"result\":[" + RPC_TRANSACTIONS.keySet().stream().map(s -> "{\"signature\":\"" + s + "\"}")
                        .collect(Collectors.joining(",")) + "]}");
            }
        });
        PUBLIC_RPC.start();
    }

    private static void respond(HttpExchange exchange, int status, String body) throws IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        exchange.getResponseHeaders().add("Content-Type", "application/json");
        exchange.sendResponseHeaders(status, bytes.length);
        try (OutputStream out = exchange.getResponseBody()) {
            out.write(bytes);
        }
    }

    @DynamicPropertySource
    static void solana(DynamicPropertyRegistry registry) {
        registry.add("rise.escrow.engine", () -> "solana");
        registry.add("rise.solana.gateway-url", () -> "http://127.0.0.1:" + GATEWAY.getAddress().getPort());
        registry.add("rise.solana.internal-api-key", () -> KEY);
        registry.add("rise.solana.beneficiary-address", () -> BENEFICIARY);
        registry.add("rise.solana.release-delay", () -> "PT0S");
        registry.add("rise.solana.retry-interval", () -> "PT0S");
        registry.add("rise.solana.relay-interval", () -> "PT1H");
        registry.add("rise.solana.relay-initial-delay", () -> "PT1H");
        registry.add("rise.solana.anchor-initial-delay", () -> "PT1H");
        registry.add("rise.solana.anchor-lag", () -> "PT0S");
        registry.add("rise.solana.public-rpc-url", () -> "http://127.0.0.1:" + PUBLIC_RPC.getAddress().getPort());
    }

    @Autowired
    ChainCommandRelay relay;
    @Autowired
    com.riseai.service.impl.ChainAnchorRelay anchorRelay;
    @Autowired
    com.riseai.service.TransparencyService transparencyService;
    @Autowired
    EscrowLedgerRepository ledgerRepository;
    @Autowired
    com.riseai.service.ChainActivityService chainActivityService;

    AuthUser creator;
    AuthUser admin;
    AuthUser donor;

    @BeforeEach
    void setUp() {
        jdbcTemplate.update("delete from chain_commands");
        jdbcTemplate.update("delete from chain_anchors");
        ANCHORS.clear();
        ANCHOR_REQUESTS.clear();
        REVERTED_KEYS.clear();
        SENT.clear();
        REVERT_ACTIONS.clear();
        KEY_TO_ACTION.clear();
        down = false;
        openHolds = 0;
        openDonorDisputes = 0;
        coSignedAt = 1_700_000_100L;
        receiptConfirmedAt = null;
        reservesAttested = false;
        creator = user(Role.CAMPAIGN_CREATOR);
        admin = user(Role.ADMIN);
        donor = user(Role.DONOR);
    }

    private void drain() {
        for (int i = 0; i < 60; i++) {
            if (relay.relayOnce() == 0) {
                return;
            }
        }
    }

    private List<String> actions() {
        return SENT.stream().map(Sent::action).toList();
    }

    private Sent sent(String action) {
        return SENT.stream().filter(s -> s.action().equals(action)).reduce((first, second) -> second).orElseThrow();
    }

    private DisbursementStatus statusOf(UUID request) {
        return disbursementRepository.findById(request).orElseThrow().getRequestStatus();
    }

    private String commandStatus(UUID reference, String action) {
        return jdbcTemplate.queryForObject("select status from chain_commands where reference_id = ? and action = ? order by seq desc limit 1",
                String.class, reference.toString(), action);
    }

    private ActiveCampaign funded(long... milestones) {
        ActiveCampaign campaign = activeCampaign(creator, admin, milestones);
        confirmedDonation(donor, admin, campaign.id(), 5_000_000);
        milestoneService.start(creator, campaign.milestones().get(0));
        return campaign;
    }

    @Test
    void commandsMirrorTheLedgerInOrderWithExactAmounts() {
        ActiveCampaign campaign = funded(3_000_000, 2_000_000);
        UUID request = requestFunds2(campaign);
        drain();

        assertThat(actions()).containsSubsequence("open", "contribution", "anchor-evidence", "reserve");
        Sent open = sent("open");
        assertThat(open.campaign()).isEqualTo(campaign.id().toString());
        assertThat(open.apiKey()).isEqualTo(KEY);
        assertThat(open.body().path("beneficiary").asText()).isEqualTo(BENEFICIARY);
        assertThat(open.body().path("target").asText()).isEqualTo("500000000");
        assertThat(open.body().path("plannedAmounts").get(0).asText()).isEqualTo("300000000");
        assertThat(open.body().path("milestoneIds").get(1).asText()).isEqualTo(campaign.milestones().get(1).toString());
        assertThat(sent("contribution").body().path("amount").asText()).isEqualTo("500000000");
        assertThat(sent("reserve").body().path("requestId").asText()).isEqualTo(request.toString());
        assertThat(sent("reserve").body().path("operationKey").asText()).startsWith("cmd-");
    }

    private UUID requestFunds2(ActiveCampaign campaign) {
        submittedEvidence(creator, campaign.milestones().get(0));
        return requestFunds(creator, campaign.milestones().get(0), 1_000_000);
    }

    private UUID approved(ActiveCampaign campaign) {
        acceptedEvidence(creator, admin, campaign.milestones().get(0));
        return approvedRequest(creator, admin, campaign.milestones().get(0), 1_000_000);
    }

    @Test
    void aReleaseIsRecordedOnlyAfterTheChainHasExecutedIt() {
        ActiveCampaign campaign = funded(3_000_000);
        UUID request = approved(campaign);
        drain();

        disbursementService.release(admin, request);
        assertThat(statusOf(request)).isEqualTo(DisbursementStatus.APPROVED);
        assertThat(ledgerRepository.existsByIdempotencyKey("RELEASE:" + request)).isFalse();

        drain();

        assertThat(actions()).containsSubsequence("queue-release", "execute-release");
        assertThat(statusOf(request)).isEqualTo(DisbursementStatus.RELEASED);
        assertThat(ledgerRepository.existsByIdempotencyKey("RELEASE:" + request)).isTrue();
        assertThat(disbursementRepository.findById(request).orElseThrow().getReleasedBy()).isEqualTo(admin.id());
    }

    @Test
    void askingForTheSameReleaseTwiceQueuesItOnce() {
        ActiveCampaign campaign = funded(3_000_000);
        UUID request = approved(campaign);
        drain();
        disbursementService.release(admin, request);
        disbursementService.release(admin, request);
        assertThat(jdbcTemplate.queryForObject("select count(*) from chain_commands where reference_id = ? and action = 'queue-release'", Integer.class, request.toString())).isEqualTo(1);
    }

    @Test
    void aRevertedExecutionKeepsTheRequestApprovedAndIsTriedAgain() {
        ActiveCampaign campaign = funded(3_000_000);
        UUID request = approved(campaign);
        drain();
        disbursementService.release(admin, request);
        REVERT_ACTIONS.put("execute-release", "window");
        for (int i = 0; i < 8; i++) {
            relay.relayOnce();
        }
        assertThat(statusOf(request)).isEqualTo(DisbursementStatus.APPROVED);
        assertThat(SENT.stream().filter(s -> s.action().equals("execute-release")).map(s -> s.body().path("operationKey").asText()).distinct().count()).isGreaterThan(1);

        REVERT_ACTIONS.clear();
        drain();
        assertThat(statusOf(request)).isEqualTo(DisbursementStatus.RELEASED);
    }

    @Test
    void aRejectedRequestCancelsTheQueuedReleaseOnChain() {
        ActiveCampaign campaign = funded(3_000_000);
        UUID request = approved(campaign);
        drain();
        REVERT_ACTIONS.put("execute-release", "window");
        disbursementService.release(admin, request);
        relay.relayOnce();
        relay.relayOnce();
        disbursementService.reject(admin, request, "No longer valid");
        drain();

        assertThat(actions()).contains("cancel-reservation");
        assertThat(commandStatus(request, "execute-release")).isEqualTo("CANCELLED");
        assertThat(statusOf(request)).isEqualTo(DisbursementStatus.REJECTED);
        assertThat(ledgerRepository.existsByIdempotencyKey("RELEASE:" + request)).isFalse();
    }

    @Test
    void anOpenDisputeIsMirroredAndHoldsTheReleaseUntilClosed() {
        ActiveCampaign campaign = funded(3_000_000);
        UUID request = approved(campaign);
        drain();
        REVERT_ACTIONS.put("execute-release", "window");
        disbursementService.release(admin, request);
        relay.relayOnce();
        relay.relayOnce();

        UUID dispute = disputeService.open(donor, campaign.id(), new OpenDisputeRequest(campaign.milestones().get(0), null, DisputeType.MISSING_EVIDENCE, "Concern", "Details", null)).id();
        drain();
        assertThat(actions()).contains("open-dispute");
        assertThat(statusOf(request)).isEqualTo(DisbursementStatus.DISPUTED);

        REVERT_ACTIONS.clear();
        relay.relayOnce();
        assertThat(statusOf(request)).as("the relay waits while the request is disputed").isEqualTo(DisbursementStatus.DISPUTED);

        AuthUser reviewer = user(Role.ADMIN);
        disputeService.assign(admin, dispute, reviewer.id());
        disputeService.resolve(reviewer, dispute, new ResolveDisputeRequest(ResolutionOutcome.DISMISSED, "Not supported"));
        drain();
        assertThat(actions()).contains("close-dispute");
        assertThat(statusOf(request)).isEqualTo(DisbursementStatus.RELEASED);
    }

    @Test
    void recordingARefundSendsOneTransactionNotARelease() {
        ActiveCampaign campaign = activeCampaign(creator, admin, 3_000_000);
        UUID donation = confirmedDonation(donor, admin, campaign.id(), 1_000_000);
        UUID refund = refundService.request(donor, donation, new CreateRefundRequest(vnd(400_000), "Changed my mind")).id();
        AuthUser reviewer = user(Role.ADMIN);
        refundService.approve(reviewer, refund, "ok");
        refundService.record(reviewer, refund);
        drain();

        assertThat(actions()).containsSubsequence("reserve-refund", "record-refund").doesNotContain("release-refund-reservation");
        assertThat(sent("reserve-refund").body().path("amount").asText()).isEqualTo("40000000");
    }

    @Test
    void aFailedCommandAlertsAndLaterCommandsStillRun() {
        activeCampaign(creator, admin, 3_000_000);
        REVERT_ACTIONS.put("open", "bad");
        drain();
        assertThat(jdbcTemplate.queryForObject("select count(*) from chain_commands where action = 'open' and status = 'FAILED'", Integer.class)).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject("select count(*) from alert_notifications where kind = 'CHAIN_COMMAND_FAILED'", Integer.class)).isGreaterThanOrEqualTo(1);
    }

    @Test
    void aGatewayOutageLeavesCommandsQueuedAndTheyDrainAfterwards() {
        down = true;
        ActiveCampaign campaign = activeCampaign(creator, admin, 3_000_000);
        relay.relayOnce();
        assertThat(commandStatus(campaign.id(), "open")).isEqualTo("PENDING");
        down = false;
        drain();
        assertThat(commandStatus(campaign.id(), "open")).isEqualTo("CONFIRMED");
    }

    @Test
    void aRolledBackActionLeavesNoCommand() {
        ActiveCampaign campaign = activeCampaign(creator, admin, 3_000_000);
        assertError(() -> requestFunds(creator, campaign.milestones().get(0), 1_000_000), com.riseai.exception.ErrorCode.INVALID_STATE_TRANSITION);
        assertThat(jdbcTemplate.queryForObject("select count(*) from chain_commands where action = 'reserve'", Integer.class)).isZero();
    }

    private com.riseai.dto.response.TransparencyReport.Anchor report(String kind) {
        return transparencyService.anchors().anchors().stream().filter(a -> a.kind().equals(kind)).findFirst().orElseThrow();
    }

    @Test
    void eachHistoryIsAnchoredAndVerifiesAgainstTheChain() {
        activeCampaign(creator, admin, 3_000_000);
        anchorRelay.anchorOnce();
        anchorRelay.anchorOnce();

        assertThat(ANCHOR_REQUESTS).extracting(n -> n.path("previousRoot").asText()).contains(ZERO);
        var ledger = report("LEDGER");
        var audit = report("AUDIT");
        assertThat(ledger.status()).isEqualTo("CONSISTENT");
        assertThat(audit.status()).isEqualTo("CONSISTENT");
        assertThat(audit.recomputedRoot()).isEqualTo(audit.anchoredRoot()).startsWith("0x").hasSize(66);
        assertThat(audit.anchoredRecordCount()).isEqualTo(audit.currentRecordCount());
        assertThat(jdbcTemplate.queryForObject("select count(*) from chain_anchors where status = 'CONFIRMED'", Integer.class)).isGreaterThanOrEqualTo(2);
    }

    @Test
    void theNextAnchorChainsOnThePreviousRootAndNothingNewMeansNoAnchor() {
        activeCampaign(creator, admin, 3_000_000);
        anchorRelay.anchorOnce();
        anchorRelay.anchorOnce();
        int requests = ANCHOR_REQUESTS.size();
        anchorRelay.anchorOnce();
        assertThat(ANCHOR_REQUESTS).as("no new records, no new anchor").hasSize(requests);

        String firstAuditRoot = ANCHORS.get("AUDIT").get(0)[0];
        user(Role.DONOR);
        activeCampaign(creator, admin, 2_000_000);
        anchorRelay.anchorOnce();
        anchorRelay.anchorOnce();
        assertThat(ANCHORS.get("AUDIT")).hasSize(2);
        assertThat(ANCHOR_REQUESTS).anySatisfy(n -> assertThat(n.path("previousRoot").asText()).isEqualTo(firstAuditRoot));
        assertThat(report("AUDIT").status()).isEqualTo("CONSISTENT");
    }

    @Test
    void aBackdatedRecordInTheDatabaseIsDetected() {
        activeCampaign(creator, admin, 3_000_000);
        anchorRelay.anchorOnce();
        anchorRelay.anchorOnce();
        assertThat(report("AUDIT").status()).isEqualTo("CONSISTENT");

        jdbcTemplate.update("insert into audit_logs (id, action, entity_type, created_at) values (?, 'FORGED_ENTRY', 'CAMPAIGN', '2000-01-01 00:00:00')",
                UUID.randomUUID().toString());

        assertThat(report("AUDIT").status()).isEqualTo("MISMATCH");
    }

    @Test
    void aForkedAnchorIsRefusedAndTheNextPassStartsFromTheChain() {
        activeCampaign(creator, admin, 3_000_000);
        ANCHORS.put("AUDIT", new CopyOnWriteArrayList<>(List.<String[]>of(new String[]{"0x" + "ab".repeat(32), "1"})));
        jdbcTemplate.update("insert into chain_anchors (id, kind, record_count, root, previous_root, status, created_at, updated_at) "
                + "values (?, 'AUDIT', 1, ?, ?, 'PENDING', utc_timestamp(6), utc_timestamp(6))", UUID.randomUUID().toString(), "0x" + "cd".repeat(32), ZERO);
        anchorRelay.anchorOnce();
        anchorRelay.anchorOnce();
        assertThat(jdbcTemplate.queryForObject("select count(*) from chain_anchors where kind = 'AUDIT' and status = 'FAILED'", Integer.class)).isEqualTo(1);
        anchorRelay.anchorOnce();
        anchorRelay.anchorOnce();
        assertThat(ANCHORS.get("AUDIT")).hasSize(2);
        assertThat(ANCHORS.get("AUDIT").get(1)[0]).isEqualTo(report("AUDIT").recomputedRoot());
    }

    private com.riseai.dto.response.CampaignChainResponse.Disbursement chainView(ActiveCampaign campaign, UUID request) {
        return transparencyService.campaignChain(null, campaign.id()).disbursements().stream()
                .filter(d -> d.disbursementId().equals(request)).findFirst().orElseThrow();
    }

    @Test
    void theChainViewFollowsAReleaseThroughTheObjectionWindow() {
        ActiveCampaign campaign = funded(3_000_000);
        UUID request = approved(campaign);
        drain();
        assertThat(transparencyService.campaignChain(null, campaign.id()).openStatus()).isEqualTo("CONFIRMED");
        assertThat(chainView(campaign, request).chainStatus()).isEqualTo("RESERVED_ON_CHAIN");

        REVERT_ACTIONS.put("execute-release", "window");
        disbursementService.release(admin, request);
        for (int i = 0; i < 4; i++) {
            relay.relayOnce();
        }
        com.riseai.dto.response.CampaignChainResponse.Disbursement waiting = chainView(campaign, request);
        assertThat(waiting.chainStatus()).isEqualTo("IN_OBJECTION_WINDOW");
        assertThat(waiting.releaseAt()).isEqualTo(java.time.Instant.ofEpochSecond(1_900_000_000L));
        assertThat(waiting.queueTxHash()).isEqualTo(SIGNATURE);
        assertThat(waiting.releaseTxHash()).isNull();

        REVERT_ACTIONS.clear();
        drain();
        com.riseai.dto.response.CampaignChainResponse.Disbursement released = chainView(campaign, request);
        assertThat(released.chainStatus()).isEqualTo("RELEASED_ON_CHAIN");
        assertThat(released.requestStatus()).isEqualTo(DisbursementStatus.RELEASED);
        assertThat(released.releaseTxHash()).isEqualTo(SIGNATURE);
        assertThat(transparencyService.campaignChain(null, campaign.id()).transactions())
                .allSatisfy(tx -> assertThat(tx.explorerUrl()).isEqualTo(tx.txHash() == null ? null : "https://explorer.solana.com/tx/" + tx.txHash() + "?cluster=devnet"));
    }

    @Test
    void aGuardianHoldShowsInTheChainViewAndKeepsTheReleaseWaiting() {
        ActiveCampaign campaign = funded(3_000_000);
        UUID request = approved(campaign);
        drain();
        REVERT_ACTIONS.put("execute-release", "held");
        openHolds = 1;
        disbursementService.release(admin, request);
        for (int i = 0; i < 4; i++) {
            relay.relayOnce();
        }
        com.riseai.dto.response.CampaignChainResponse.Disbursement held = chainView(campaign, request);
        assertThat(held.chainStatus()).isEqualTo("HELD_BY_GUARDIAN");
        assertThat(held.openGuardianHolds()).isEqualTo(1);
        assertThat(held.requestStatus()).as("a hold is chain-side; the backend request stays approved").isEqualTo(DisbursementStatus.APPROVED);
        assertThat(statusOf(request)).isEqualTo(DisbursementStatus.APPROVED);
    }

    @Test
    void aHoldPlacedInTheObjectionWindowStopsTheReleaseWithoutSendingIt() {
        ActiveCampaign campaign = funded(3_000_000);
        UUID request = approved(campaign);
        drain();
        disbursementService.release(admin, request);
        for (int i = 0; i < 20 && !"CONFIRMED".equals(commandStatus(request, "queue-release")); i++) {
            relay.relayOnce();
        }
        openHolds = 1;
        for (int i = 0; i < 4; i++) {
            relay.relayOnce();
        }
        assertThat(actions()).doesNotContain("execute-release");
        assertThat(commandStatus(request, "execute-release")).isEqualTo("PENDING");

        openHolds = 0;
        drain();
        assertThat(statusOf(request)).isEqualTo(DisbursementStatus.RELEASED);
    }

    private static String sha256(String... hexParts) throws Exception {
        java.security.MessageDigest digest = java.security.MessageDigest.getInstance("SHA-256");
        for (String part : hexParts) {
            digest.update(java.util.HexFormat.of().parseHex(part));
        }
        return java.util.HexFormat.of().formatHex(digest.digest());
    }

    private static String hex(UUID id) {
        return id.toString().replace("-", "");
    }

    @Test
    void aDonorsDisputeRootGoesOnChainAndOnlyAValidProofIsRelayedOnce() throws Exception {
        ActiveCampaign campaign = activeCampaign(creator, admin, 3_000_000, 2_000_000);
        UUID first = campaign.milestones().get(0);
        UUID second = campaign.milestones().get(1);
        String rootSecret = "ab".repeat(32);
        String firstSecret = sha256(rootSecret, hex(first));
        String secondSecret = sha256(rootSecret, hex(second));
        String firstLeaf = sha256("00", hex(first), sha256(firstSecret));
        String secondLeaf = sha256("00", hex(second), sha256(secondSecret));
        String root = "0x" + sha256("01", firstLeaf, secondLeaf);
        var firstDispute = new com.riseai.dto.request.OpenChainDisputeRequest(first, "0x" + firstSecret, 0, List.of("0x" + secondLeaf));

        UUID donation = donationService.create(donor, campaign.id(),
                new com.riseai.dto.request.CreateDonationRequest(vnd(5_000_000), "VND", null, false, null, root), null).id();
        donationService.confirm(admin, donation, null);
        drain();
        assertThat(sent("contribution").body().path("disputeRoot").asText()).isEqualTo(root);
        assertThat(donationService.get(donor, donation).disputeRoot()).isEqualTo(root);

        assertError(() -> donationService.openChainDispute(donor, donation,
                new com.riseai.dto.request.OpenChainDisputeRequest(first, "0x" + secondSecret, 0, firstDispute.proof())), com.riseai.exception.ErrorCode.INVALID_REQUEST);
        assertError(() -> donationService.openChainDispute(user(Role.DONOR), donation, firstDispute), com.riseai.exception.ErrorCode.RESOURCE_NOT_FOUND);
        assertThat(actions()).doesNotContain("donor-dispute");

        donationService.openChainDispute(donor, donation, firstDispute);
        assertError(() -> donationService.openChainDispute(donor, donation, firstDispute), com.riseai.exception.ErrorCode.DUPLICATE_OPERATION);
        drain();
        Sent dispute = sent("donor-dispute");
        assertThat(dispute.body().path("milestoneId").asText()).isEqualTo(first.toString());
        assertThat(dispute.body().path("milestoneSecret").asText()).isEqualTo("0x" + firstSecret);
        assertThat(dispute.body().path("leafIndex").asInt(-1)).isZero();
        assertThat(dispute.body().path("proof").get(0).asText()).isEqualTo("0x" + secondLeaf);
        assertThat(dispute.body().has("rootSecret")).isFalse();

        donationService.openChainDispute(donor, donation,
                new com.riseai.dto.request.OpenChainDisputeRequest(second, "0x" + secondSecret, 1, List.of("0x" + firstLeaf)));
    }

    @Test
    void aDonorDisputeShowsInTheChainViewAndAQueueRevertWaitsInsteadOfFailing() {
        ActiveCampaign campaign = funded(3_000_000);
        UUID request = approved(campaign);
        drain();
        REVERT_ACTIONS.put("queue-release", "disputed");
        openDonorDisputes = 1;
        disbursementService.release(admin, request);
        for (int i = 0; i < 4; i++) {
            relay.relayOnce();
        }
        assertThat(commandStatus(request, "queue-release")).as("a temporary on-chain block keeps the command waiting").isEqualTo("PENDING");
        assertThat(actions()).as("nothing is sent while the milestone is blocked").doesNotContain("queue-release");
        assertThat(chainView(campaign, request).chainStatus()).isEqualTo("BLOCKED_BY_DISPUTE");

        REVERT_ACTIONS.clear();
        openDonorDisputes = 0;
        drain();
        assertThat(statusOf(request)).isEqualTo(DisbursementStatus.RELEASED);
    }

    @Test
    void aReleaseWaitsForTheCoSignerWithoutSendingATransaction() {
        ActiveCampaign campaign = funded(3_000_000);
        UUID request = approved(campaign);
        drain();
        coSignedAt = null;
        disbursementService.release(admin, request);
        for (int i = 0; i < 4; i++) {
            relay.relayOnce();
        }
        assertThat(actions()).as("no transaction is sent before the co-signer consents").doesNotContain("queue-release");
        assertThat(commandStatus(request, "queue-release")).isEqualTo("PENDING");
        long contributionsBefore = actions().stream().filter("contribution"::equals).count();
        confirmedDonation(user(Role.DONOR), admin, campaign.id(), 1_000_000);
        drain();
        assertThat(actions().stream().filter("contribution"::equals).count())
                .as("the waiting release does not hold up the campaign's later commands").isEqualTo(contributionsBefore + 1);
        assertThat(commandStatus(request, "queue-release")).isEqualTo("PENDING");
        com.riseai.dto.response.CampaignChainResponse.Disbursement waiting = chainView(campaign, request);
        assertThat(waiting.chainStatus()).isEqualTo("AWAITING_CO_SIGN");
        assertThat(waiting.coSignedAt()).isNull();
        assertThat(transparencyService.chainConfig().coSignerAddress()).isEqualTo(CO_SIGNER);

        coSignedAt = 1_700_000_100L;
        drain();
        assertThat(actions()).containsSubsequence("queue-release", "execute-release");
        assertThat(statusOf(request)).isEqualTo(DisbursementStatus.RELEASED);
        assertThat(chainView(campaign, request).coSignedAt()).isEqualTo(java.time.Instant.ofEpochSecond(1_700_000_100L));
    }

    @Test
    void afterAReleaseThePayoutIsRecordedAndTheBeneficiarysConfirmationShows() {
        ActiveCampaign campaign = funded(3_000_000);
        UUID request = approved(campaign);
        drain();
        disbursementService.release(admin, request);
        drain();

        assertThat(actions()).containsSubsequence("queue-release", "execute-release", "record-payout");
        Sent payout = sent("record-payout");
        assertThat(payout.body().path("requestId").asText()).isEqualTo(request.toString());
        assertThat(payout.body().path("bankReferenceHash").asText()).isEqualTo(ChainValues.simulatedPayoutReference(request));
        com.riseai.dto.response.CampaignChainResponse.Disbursement unconfirmed = chainView(campaign, request);
        assertThat(unconfirmed.payoutTxHash()).isEqualTo(SIGNATURE);
        assertThat(unconfirmed.receiptConfirmedAt()).isNull();

        receiptConfirmedAt = 1_700_000_500L;
        assertThat(chainView(campaign, request).receiptConfirmedAt()).isEqualTo(java.time.Instant.ofEpochSecond(1_700_000_500L));
    }

    @Test
    void reservesShowTheGuardiansAttestationInVnd() {
        com.riseai.dto.response.ReservesResponse none = transparencyService.reserves();
        assertThat(none.onChain()).isTrue();
        assertThat(none.attested()).isFalse();
        assertThat(none.currentHeld()).isEqualByComparingTo("5000000");

        reservesAttested = true;
        com.riseai.dto.response.ReservesResponse attested = transparencyService.reserves();
        assertThat(attested.attested()).isTrue();
        assertThat(attested.period()).isEqualTo(3L);
        assertThat(attested.bankBalance()).isEqualByComparingTo("4900000");
        assertThat(attested.heldAtAttestation()).isEqualByComparingTo("5000000");
        assertThat(attested.gap()).isEqualByComparingTo("100000");
        assertThat(attested.attestedAt()).isEqualTo(java.time.Instant.ofEpochSecond(1_700_000_000L));
        assertThat(attested.stale()).as("an attestation older than seven days is flagged").isTrue();
        assertThat(none.stale()).isNull();

        down = true;
        assertThat(transparencyService.reserves().available()).isFalse();
    }

    private static void onChain(String signature, String feePayer, String instruction, boolean success, long toBeneficiary) {
        String balance = "{\"owner\":\"" + BENEFICIARY + "\",\"mint\":\"" + MINT + "\",\"uiTokenAmount\":{\"amount\":\"" + toBeneficiary + "\"}}";
        RPC_TRANSACTIONS.put(signature, "{\"slot\":60816125,\"blockTime\":1794284747,\"transaction\":{\"message\":{\"accountKeys\":[{\"pubkey\":\""
                + feePayer + "\"}]}},\"meta\":{\"err\":" + (success ? "null" : "{\"InstructionError\":[0,{\"Custom\":6020}]}")
                + ",\"logMessages\":[\"Program " + PROGRAM + " invoke [1]\",\"Program log: Instruction: " + instruction + "\"]"
                + ",\"preTokenBalances\":[],\"postTokenBalances\":[" + (toBeneficiary == 0 ? "" : balance) + "]}}");
    }

    @Test
    void theProgramsActivityIsCheckedAgainstThePlatformsRecords() {
        funded(3_000_000);
        drain();
        onChain(SIGNATURE, OPERATOR, "RecordContribution", true, 0);
        onChain("2".repeat(88), GUARDIAN, "PlaceGuardianHold", true, 0);
        onChain("3".repeat(88), OPERATOR, "ExecuteRelease", false, 0);
        onChain("4".repeat(88), APPROVER, "ExecuteRelease", true, 1_000_000_000);

        com.riseai.dto.response.ChainActivityResponse activity = chainActivityService.activity(null);
        assertThat(activity.available()).isTrue();
        assertThat(activity.source()).isEqualTo("PUBLIC_SOLANA_RPC");
        assertThat(activity.programAddress()).isEqualTo(PROGRAM);
        assertThat(activity.nextPageToken()).as("a short page is the last one").isNull();
        assertThat(activity.items()).extracting(com.riseai.dto.response.ChainActivityResponse.Item::check)
                .containsExactly("RECORDED", "INDEPENDENT", "REVERTED", "UNRECORDED");
        assertThat(activity.items()).extracting(com.riseai.dto.response.ChainActivityResponse.Item::method)
                .containsExactly("recordContribution", "placeGuardianHold", "executeRelease", "executeRelease");
        assertThat(activity.items()).extracting(com.riseai.dto.response.ChainActivityResponse.Item::signer)
                .containsExactly("PLATFORM", "GUARDIAN", "PLATFORM", "PLATFORM");
        assertThat(activity.unrecordedCount()).isEqualTo(1);
        assertThat(activity.items().get(3).rvndToBeneficiary()).isEqualByComparingTo("10000000");
        assertThat(activity.items().get(0).explorerUrl()).isEqualTo("https://explorer.solana.com/tx/" + SIGNATURE + "?cluster=devnet");
        assertThat(RPC_CALLS.get(0).path("params").get(0).asText()).isEqualTo(PROGRAM);

        assertThat(chainActivityService.activity(SIGNATURE).available()).as("an RPC outage is reported, never guessed").isFalse();
        assertThat(chainActivityService.activity("not a signature").available()).isFalse();
    }

    @Test
    void theChainConfigNamesTheClusterProgramAndExplorer() {
        com.riseai.dto.response.ChainConfigResponse config = transparencyService.chainConfig();
        assertThat(config.onChain()).isTrue();
        assertThat(config.available()).isTrue();
        assertThat(config.network()).isEqualTo("DEVNET");
        assertThat(config.programAddress()).isEqualTo(PROGRAM);
        assertThat(config.mintAddress()).isEqualTo(MINT);
        assertThat(config.beneficiaryAddress()).isEqualTo(BENEFICIARY);
        assertThat(config.explorerAddressUrl()).isEqualTo("https://explorer.solana.com/address/{id}?cluster=devnet");
        assertThat(config.guardianAddress()).isEqualTo(GUARDIAN);
        assertThat(config.guardianHoldMaxSeconds()).isEqualTo(14L * 24 * 3600);
    }

    @Test
    void theCampaignsCommandsWaitForTheirHead() {
        ActiveCampaign campaign = funded(3_000_000);
        relay.relayOnce();
        assertThat(actions()).containsExactly("open");
        assertThat(Set.copyOf(SENT.stream().map(Sent::campaign).toList())).containsExactly(campaign.id().toString());
    }
}
