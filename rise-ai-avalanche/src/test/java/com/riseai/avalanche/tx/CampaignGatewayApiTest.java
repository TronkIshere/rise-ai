package com.riseai.avalanche.tx;

import com.riseai.avalanche.AvalancheGatewayApplication;
import com.riseai.avalanche.signer.SignerRegistry;
import com.riseai.avalanche.signer.SignerRole;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.web3j.abi.FunctionEncoder;
import org.web3j.abi.datatypes.Address;
import org.web3j.abi.datatypes.Function;
import org.web3j.abi.datatypes.generated.Bytes32;
import org.web3j.crypto.Hash;
import org.web3j.utils.Numeric;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

/** The gateway API over HTTP against the real CampaignEscrow, a real Anvil and MySQL. */
@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(classes = AvalancheGatewayApplication.class, webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@org.springframework.test.annotation.DirtiesContext(classMode = org.springframework.test.annotation.DirtiesContext.ClassMode.AFTER_CLASS)
class CampaignGatewayApiTest {

    private static final String KEY = "test-internal-key";
    private static final String BENEFICIARY = "0x" + "b0".repeat(20);
    private static final ContractFixtures.Stack STACK;
    private static final Path MANIFEST;

    static {
        LocalStack.start();
        STACK = ContractFixtures.deployStack(LocalStack.anvilUrl());
        try {
            MANIFEST = ContractFixtures.writeManifest(Files.createTempFile("avalanche-manifest", ".json"), "LOCAL_SIMULATION", 31337, STACK, 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("avalanche.environment", () -> "LOCAL_SIMULATION");
        registry.add("avalanche.rpc.primary.url", LocalStack::anvilUrl);
        registry.add("avalanche.rpc.min-gap-ms", () -> "0");
        registry.add("avalanche.signers.enabled", () -> "true");
        registry.add("avalanche.tx.enabled", () -> "true");
        registry.add("avalanche.tx.reconcile-interval-ms", () -> "200");
        registry.add("avalanche.db.url", LocalStack::jdbcUrl);
        registry.add("avalanche.db.username", LocalStack::dbUser);
        registry.add("avalanche.db.password", LocalStack::dbPassword);
        registry.add("avalanche.deployment-manifest", () -> MANIFEST.toString());
        registry.add("avalanche.internal-api-key", () -> KEY);
    }

    @Autowired
    TestRestTemplate rest;
    @Autowired
    SignerRegistry registry;
    private static boolean prepared;

    @BeforeAll
    static void clean() {
        JdbcTemplate jdbc = new JdbcTemplate(LocalStack.dataSource());
        jdbc.update("DELETE FROM avalanche_tx");
        jdbc.update("DELETE FROM avalanche_nonce");
        AnvilRpc.setAutomine(LocalStack.anvilUrl(), true);
    }

    private void grant(String role, SignerRole signer) {
        grant(STACK.escrow(), role, signer);
    }

    private void grant(String contract, String role, SignerRole signer) {
        ContractFixtures.sendFromAdmin(LocalStack.anvilUrl(), contract, FunctionEncoder.encode(new Function("grantRole", List.of(
                new Bytes32(Numeric.hexStringToByteArray(Hash.sha3String(role))), new Address(registry.get(signer).address())), List.of())));
    }

    private synchronized void prepareChain() {
        if (prepared) {
            return;
        }
        for (SignerRole role : SignerRole.values()) {
            AnvilRpc.fund(LocalStack.anvilUrl(), registry.get(role).address());
        }
        grant("OPERATOR_ROLE", SignerRole.OPERATOR);
        grant("APPROVER_ROLE", SignerRole.APPROVER);
        grant(STACK.anchor(), "ANCHORER_ROLE", SignerRole.ANCHORER);
        prepared = true;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    private Map<String, Object> exchange(HttpMethod method, String path, String key, String body, int expectedStatus) {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (key != null) {
            headers.set("X-Internal-Api-Key", key);
        }
        ResponseEntity<Map> response = rest.exchange(path, method, new HttpEntity<>(body, headers), Map.class);
        assertEquals(expectedStatus, response.getStatusCode().value(), path + " -> " + response.getBody());
        return response.getBody();
    }

    private Map<String, Object> get(String path) {
        return exchange(HttpMethod.GET, "/api/v1/avalanche" + path, null, null, 200);
    }

    private static String id(String seed) {
        return Hash.sha3String(seed);
    }

    private static String fresh() {
        return id(UUID.randomUUID().toString());
    }

    private static String actionPath(String campaign, String action) {
        return "/api/v1/avalanche/campaigns/" + campaign + "/actions/" + action + "/execute";
    }

    /** Sends a command and waits for its final on-chain outcome. */
    private String run(String campaign, String action, String fields) throws InterruptedException {
        String key = "op-" + UUID.randomUUID();
        String body = "{\"operationKey\":\"" + key + "\"" + (fields.isEmpty() ? "" : "," + fields) + "}";
        exchange(HttpMethod.POST, actionPath(campaign, action), KEY, body, 200);
        return await(key);
    }

    private String await(String key) throws InterruptedException {
        String state = null;
        for (int i = 0; i < 100; i++) {
            state = (String) get("/transactions/" + key).get("state");
            if (state.equals("CONFIRMED") || state.equals("FINALIZED") || state.equals("REVERTED") || state.equals("FAILED")) {
                return state;
            }
            Thread.sleep(100);
        }
        return state;
    }

    private static boolean ok(String state) {
        return state.equals("CONFIRMED") || state.equals("FINALIZED");
    }

    private void assertOk(String state) {
        assertEquals(true, ok(state), "state was " + state);
    }

    /** An open campaign with donated funds and one reservation; returns {campaign, milestone, request}. */
    private String[] reserved() throws InterruptedException {
        prepareChain();
        String campaign = fresh();
        String milestone = fresh();
        String request = fresh();
        assertOk(run(campaign, "open", "\"beneficiary\":\"" + BENEFICIARY + "\",\"target\":\"100000\",\"releaseDelay\":60,\"milestoneIds\":[\"" + milestone + "\"],\"plannedAmounts\":[\"100000\"]"));
        assertOk(run(campaign, "contribution", "\"donationId\":\"" + fresh() + "\",\"amount\":\"80000\""));
        assertOk(run(campaign, "reserve", "\"milestoneId\":\"" + milestone + "\",\"requestId\":\"" + request + "\",\"amount\":\"30000\""));
        return new String[]{campaign, milestone, request};
    }

    private void acceptEvidence(String campaign, String milestone) throws InterruptedException {
        String evidence = fresh();
        assertOk(run(campaign, "anchor-evidence", "\"milestoneId\":\"" + milestone + "\",\"evidenceId\":\"" + evidence + "\",\"contentHash\":\"" + fresh() + "\""));
        assertOk(run(campaign, "decide-evidence", "\"evidenceId\":\"" + evidence + "\",\"accepted\":true"));
    }

    private java.math.BigInteger beneficiaryBalance() {
        return new java.math.BigInteger((String) get("/assets/balance?address=" + BENEFICIARY).get("balanceBaseUnits"));
    }

    private static void passObjectionWindow() {
        AnvilRpc.call(LocalStack.anvilUrl(), "evm_increaseTime", "61");
        AnvilRpc.mine(LocalStack.anvilUrl());
    }

    @Test
    void configNamesTheSimulatedAssetAndNoRealMoney() {
        Map<String, Object> config = get("/config");
        assertEquals("RISE_VND", config.get("tokenKind"));
        assertEquals(true, config.get("isSimulated"));
        assertEquals(STACK.escrow(), config.get("escrow"));
        assertEquals(STACK.anchor(), config.get("anchor"));
    }

    @Test
    void theFullMilestoneReleaseRunsThroughTheObjectionWindow() throws Exception {
        String[] r = reserved();
        String campaign = r[0];
        String milestone = r[1];
        String request = r[2];
        acceptEvidence(campaign, milestone);
        java.math.BigInteger balanceBefore = beneficiaryBalance();

        assertOk(coSign(campaign, request));
        assertOk(run(campaign, "queue-release", "\"requestId\":\"" + request + "\""));
        assertEquals("QUEUED", get("/campaigns/" + campaign + "/reservations/" + request).get("status"));

        assertEquals("REVERTED", run(campaign, "execute-release", "\"requestId\":\"" + request + "\""), "the window has not passed");
        assertEquals(balanceBefore, beneficiaryBalance(), "a refused release paid nothing");
        assertEquals("30000", get("/campaigns/" + campaign).get("reserved"), "a refused release moved nothing");

        passObjectionWindow();
        assertOk(run(campaign, "execute-release", "\"requestId\":\"" + request + "\""));
        assertEquals(balanceBefore.add(java.math.BigInteger.valueOf(30000)), beneficiaryBalance(), "the beneficiary received the release");
        Map<String, Object> c = get("/campaigns/" + campaign);
        assertEquals("ACTIVE", c.get("status"));
        assertEquals("30000", c.get("disbursed"));
        assertEquals("50000", c.get("available"));
        assertEquals("0", c.get("reserved"));
        assertEquals("30000", get("/campaigns/" + campaign + "/milestones/" + milestone).get("released"));
        assertEquals("RELEASED", get("/campaigns/" + campaign + "/reservations/" + request).get("status"));
    }

    @Test
    void anOpenDisputeStopsTheReleaseEvenAfterTheWindow() throws Exception {
        String[] r = reserved();
        acceptEvidence(r[0], r[1]);
        assertOk(coSign(r[0], r[2]));
        assertOk(run(r[0], "queue-release", "\"requestId\":\"" + r[2] + "\""));
        String dispute = fresh();
        assertOk(run(r[0], "open-dispute", "\"milestoneId\":\"" + r[1] + "\",\"disputeId\":\"" + dispute + "\""));
        passObjectionWindow();
        assertEquals("REVERTED", run(r[0], "execute-release", "\"requestId\":\"" + r[2] + "\""));
        assertEquals("0", get("/campaigns/" + r[0]).get("disbursed"));

        assertOk(run(r[0], "close-dispute", "\"disputeId\":\"" + dispute + "\""));
        assertOk(run(r[0], "execute-release", "\"requestId\":\"" + r[2] + "\""));
        assertEquals("30000", get("/campaigns/" + r[0]).get("disbursed"));
    }

    private String asGuardian(String data) throws InterruptedException {
        return sendAs(ContractFixtures.GUARDIAN, data);
    }

    private String coSign(String campaign, String request) throws InterruptedException {
        return sendAs(ContractFixtures.CO_SIGNER, FunctionEncoder.encode(new Function("coSignRelease", List.of(b32(campaign), b32(request)), List.of())));
    }

    private String sendAs(String from, String data) throws InterruptedException {
        String hash = ContractFixtures.sendFrom(LocalStack.anvilUrl(), from, STACK.escrow(), data);
        for (int i = 0; i < 100; i++) {
            Map<String, Object> status = get("/transactions/by-hash/" + hash);
            String state = (String) status.get("state");
            if (!state.equals("PENDING") && !state.equals("UNKNOWN")) {
                return state;
            }
            Thread.sleep(100);
        }
        return "TIMEOUT";
    }

    private static Bytes32 b32(String hex) {
        return new Bytes32(Numeric.hexStringToByteArray(hex));
    }

    @Test
    void aGuardianHoldStopsTheReleaseUntilTheGuardianLiftsIt() throws Exception {
        String[] r = reserved();
        acceptEvidence(r[0], r[1]);
        assertOk(coSign(r[0], r[2]));
        assertOk(run(r[0], "queue-release", "\"requestId\":\"" + r[2] + "\""));
        String hold = fresh();
        String placed = asGuardian(FunctionEncoder.encode(new Function("placeHold", List.of(b32(r[0]), b32(r[1]), b32(hold), b32(fresh())), List.of())));
        assertEquals(true, ok(placed), "the guardian placed the hold directly on-chain: " + placed);
        assertEquals(1, ((Number) get("/campaigns/" + r[0] + "/milestones/" + r[1]).get("openHolds")).intValue());

        passObjectionWindow();
        assertEquals("REVERTED", run(r[0], "execute-release", "\"requestId\":\"" + r[2] + "\""), "the platform cannot release a held milestone");
        assertEquals("0", get("/campaigns/" + r[0]).get("disbursed"));

        assertOk(asGuardian(FunctionEncoder.encode(new Function("liftHold", List.of(b32(r[0]), b32(hold)), List.of()))));
        assertEquals(0, ((Number) get("/campaigns/" + r[0] + "/milestones/" + r[1]).get("openHolds")).intValue());
        assertOk(run(r[0], "execute-release", "\"requestId\":\"" + r[2] + "\""));
        assertEquals("30000", get("/campaigns/" + r[0]).get("disbursed"));
    }

    private static byte[] sha256(byte[]... parts) throws Exception {
        java.security.MessageDigest digest = java.security.MessageDigest.getInstance("SHA-256");
        for (byte[] part : parts) {
            digest.update(part);
        }
        return digest.digest();
    }

    @Test
    void aDonorDisputeRelayedByThePlatformBlocksTheReleaseAndThePlatformCannotCloseIt() throws Exception {
        prepareChain();
        String campaign = fresh();
        String milestone = fresh();
        String request = fresh();
        String donation = fresh();
        byte[] rootSecret = Numeric.hexStringToByteArray(fresh());
        byte[] milestoneSecret = sha256(rootSecret, Numeric.hexStringToByteArray(milestone));
        String leaf = Numeric.toHexString(sha256(Numeric.hexStringToByteArray(milestone), sha256(milestoneSecret)));
        String root = Numeric.toHexString(sha256(Numeric.hexStringToByteArray(leaf)));

        assertOk(run(campaign, "open", "\"beneficiary\":\"" + BENEFICIARY + "\",\"target\":\"100000\",\"releaseDelay\":60,\"milestoneIds\":[\"" + milestone + "\"],\"plannedAmounts\":[\"100000\"]"));
        assertOk(run(campaign, "contribution", "\"donationId\":\"" + donation + "\",\"amount\":\"80000\",\"disputeRoot\":\"" + root + "\""));
        assertOk(run(campaign, "reserve", "\"milestoneId\":\"" + milestone + "\",\"requestId\":\"" + request + "\",\"amount\":\"30000\""));
        acceptEvidence(campaign, milestone);
        assertOk(coSign(campaign, request));

        String dispute = "\"donationId\":\"" + donation + "\",\"milestoneId\":\"" + milestone + "\",\"leaves\":[\"" + leaf + "\"],\"milestoneSecret\":\"";
        assertEquals("REVERTED", run(campaign, "donor-dispute", dispute + fresh() + "\""), "a guessed secret is refused");
        assertOk(run(campaign, "donor-dispute", dispute + Numeric.toHexString(milestoneSecret) + "\""));
        assertEquals(1, ((Number) get("/campaigns/" + campaign + "/milestones/" + milestone).get("openDonorDisputes")).intValue());
        assertEquals("REVERTED", run(campaign, "queue-release", "\"requestId\":\"" + request + "\""), "a donor dispute blocks the release");

        String disputeId = Numeric.toHexString(org.web3j.crypto.Hash.sha3(Numeric.hexStringToByteArray(donation + milestone.substring(2))));
        assertEquals("REVERTED", run(campaign, "close-dispute", "\"disputeId\":\"" + disputeId + "\""), "the platform's close-dispute does not reach donor disputes");
        assertOk(asGuardian(FunctionEncoder.encode(new Function("closeDonorDispute", List.of(b32(campaign), b32(disputeId)), List.of()))));
        assertEquals(0, ((Number) get("/campaigns/" + campaign + "/milestones/" + milestone).get("openDonorDisputes")).intValue());
        assertOk(run(campaign, "queue-release", "\"requestId\":\"" + request + "\""));
    }

    @Test
    void aReleasedRequestGetsAPayoutRecordThatOnlyTheBeneficiaryConfirms() throws Exception {
        String[] r = reserved();
        acceptEvidence(r[0], r[1]);
        String bankReference = fresh();
        assertEquals("REVERTED", run(r[0], "record-payout", "\"requestId\":\"" + r[2] + "\",\"bankReferenceHash\":\"" + bankReference + "\""),
                "nothing was released yet");
        assertOk(coSign(r[0], r[2]));
        assertOk(run(r[0], "queue-release", "\"requestId\":\"" + r[2] + "\""));
        passObjectionWindow();
        assertOk(run(r[0], "execute-release", "\"requestId\":\"" + r[2] + "\""));
        assertEquals(false, get("/campaigns/" + r[0] + "/payouts/" + r[2]).get("recorded"));

        assertOk(run(r[0], "record-payout", "\"requestId\":\"" + r[2] + "\",\"bankReferenceHash\":\"" + bankReference + "\""));
        Map<String, Object> payout = get("/campaigns/" + r[0] + "/payouts/" + r[2]);
        assertEquals(true, payout.get("recorded"));
        assertEquals(bankReference, payout.get("bankReferenceHash"));
        assertEquals(null, payout.get("confirmedAt"), "the beneficiary has not confirmed yet");
    }

    @Test
    void reservesShowTheHeldTotalAndTheGuardiansAttestation() throws Exception {
        reserved();
        Map<String, Object> config = get("/config");
        assertEquals(ContractFixtures.GUARDIAN, config.get("guardianAddress"));
        assertEquals(14 * 24 * 3600, ((Number) config.get("guardianHoldMaxSeconds")).intValue());
        Map<String, Object> before = get("/reserves");
        java.math.BigInteger held = new java.math.BigInteger((String) before.get("currentHeld"));
        long period = 1_000_000L + (System.nanoTime() % 1_000_000L);
        java.math.BigInteger bank = held.subtract(java.math.BigInteger.ONE);
        String statement = fresh();
        assertOk(asGuardian(FunctionEncoder.encode(new Function("attestReserves", List.of(new org.web3j.abi.datatypes.generated.Uint64(period),
                new org.web3j.abi.datatypes.generated.Uint256(bank), b32(statement)), List.of()))));
        Map<String, Object> after = get("/reserves");
        assertEquals(true, after.get("attested"));
        assertEquals(ContractFixtures.GUARDIAN, after.get("attester"));
        assertEquals(bank.toString(), after.get("bankBalance"));
        assertEquals("1", after.get("gap"), "the bank held one base unit less than the escrow");
        assertEquals(statement, after.get("statementHash"));
    }

    @Test
    void aReleaseWaitsForTheIndependentCoSigner() throws Exception {
        String[] r = reserved();
        acceptEvidence(r[0], r[1]);
        assertEquals("REVERTED", run(r[0], "queue-release", "\"requestId\":\"" + r[2] + "\""), "no co-sign yet");
        assertEquals(null, get("/campaigns/" + r[0] + "/reservations/" + r[2]).get("coSignedAt"));
        assertOk(coSign(r[0], r[2]));
        Map<String, Object> reservation = get("/campaigns/" + r[0] + "/reservations/" + r[2]);
        assertEquals(ContractFixtures.CO_SIGNER, reservation.get("coSigner"));
        assertEquals(true, ((Number) reservation.get("coSignedAt")).longValue() > 0);
        assertOk(run(r[0], "queue-release", "\"requestId\":\"" + r[2] + "\""));
        assertEquals(ContractFixtures.CO_SIGNER, get("/config").get("coSignerAddress"));
    }

    @Test
    void aReleaseCannotBeQueuedWithoutAcceptedEvidence() throws Exception {
        String[] r = reserved();
        assertEquals("REVERTED", run(r[0], "queue-release", "\"requestId\":\"" + r[2] + "\""));
        assertEquals("RESERVED", get("/campaigns/" + r[0] + "/reservations/" + r[2]).get("status"));
    }

    @Test
    void refundReturnsToTheTreasuryThroughTheApprover() throws Exception {
        prepareChain();
        String campaign = fresh();
        String donation = fresh();
        String refund = fresh();
        assertOk(run(campaign, "open", "\"beneficiary\":\"" + BENEFICIARY + "\",\"target\":\"100\",\"releaseDelay\":60,\"milestoneIds\":[\"" + fresh() + "\"],\"plannedAmounts\":[\"100\"]"));
        assertOk(run(campaign, "contribution", "\"donationId\":\"" + donation + "\",\"amount\":\"100\""));
        assertOk(run(campaign, "reserve-refund", "\"donationId\":\"" + donation + "\",\"refundId\":\"" + refund + "\",\"amount\":\"40\""));
        assertEquals("40", get("/campaigns/" + campaign).get("refundReserved"));
        assertOk(run(campaign, "record-refund", "\"refundId\":\"" + refund + "\""));
        Map<String, Object> c = get("/campaigns/" + campaign);
        assertEquals("40", c.get("refunded"));
        assertEquals("60", c.get("available"));
    }

    @Test
    void aRepeatedOperationKeyIsIdempotentAndAChangedOneConflicts() throws Exception {
        prepareChain();
        String campaign = fresh();
        String body = "{\"operationKey\":\"op-dup-" + campaign.substring(2, 18) + "\",\"beneficiary\":\"" + BENEFICIARY
                + "\",\"target\":\"5\",\"releaseDelay\":60,\"milestoneIds\":[\"" + id("dup-m") + "\"],\"plannedAmounts\":[\"5\"]}";
        Map<String, Object> first = exchange(HttpMethod.POST, actionPath(campaign, "open"), KEY, body, 200);
        Map<String, Object> second = exchange(HttpMethod.POST, actionPath(campaign, "open"), KEY, body, 200);
        assertNotNull(first.get("txHash"));
        assertEquals(first.get("txHash"), second.get("txHash"));
        assertEquals(first.get("nonce"), second.get("nonce"));
        exchange(HttpMethod.POST, actionPath(campaign, "open"), KEY, body.replace("\"target\":\"5\"", "\"target\":\"6\"").replace("[\"5\"]", "[\"6\"]"), 409);
    }

    private String anchor(String kind, String root, String previous, long count) throws InterruptedException {
        String key = "op-" + UUID.randomUUID();
        exchange(HttpMethod.POST, "/api/v1/avalanche/anchors/" + kind + "/execute", KEY,
                "{\"operationKey\":\"" + key + "\",\"root\":\"" + root + "\",\"previousRoot\":\"" + previous + "\",\"recordCount\":" + count + "}", 200);
        return await(key);
    }

    @Test
    void anchorsChainOnTheirPreviousRootAndCannotBeForked() throws Exception {
        prepareChain();
        String zero = "0x" + "0".repeat(64);
        assertEquals(0, ((Number) get("/anchors/FINDINGS/latest").get("count")).intValue());
        String first = fresh();
        String second = fresh();
        assertOk(anchor("FINDINGS", first, zero, 3));
        assertEquals("REVERTED", anchor("FINDINGS", second, zero, 4), "a second anchor must name the first as its previous root");
        assertEquals("REVERTED", anchor("FINDINGS", second, first, 2), "the record count can never shrink");
        assertOk(anchor("FINDINGS", second, first, 4));
        Map<String, Object> latest = get("/anchors/FINDINGS/latest");
        assertEquals(2, ((Number) latest.get("count")).intValue());
        assertEquals(second, latest.get("root"));
        assertEquals(4, ((Number) latest.get("recordCount")).intValue());
        assertEquals(STACK.anchor(), latest.get("anchorContract"));
        exchange(HttpMethod.GET, "/api/v1/avalanche/anchors/WALLETS/latest", null, null, 400);
    }

    @Test
    void mutatingCallsNeedTheInternalKey() {
        exchange(HttpMethod.POST, actionPath(fresh(), "contribution"), null, "{}", 401);
        exchange(HttpMethod.POST, actionPath(fresh(), "contribution"), "wrong-key", "{}", 401);
    }

    @Test
    void malformedCommandsAreRefusedBeforeAnythingIsSigned() {
        String op = "\"operationKey\":\"op-bad\"";
        exchange(HttpMethod.POST, actionPath(fresh(), "steal"), KEY, "{" + op + "}", 400);
        exchange(HttpMethod.POST, actionPath("0x12", "status"), KEY, "{" + op + ",\"status\":\"ACTIVE\"}", 400);
        exchange(HttpMethod.POST, actionPath(fresh(), "status"), KEY, "{" + op + ",\"status\":\"NONE\"}", 400);
        exchange(HttpMethod.POST, actionPath(fresh(), "contribution"), KEY, "{" + op + ",\"donationId\":\"" + fresh() + "\",\"amount\":\"-1\"}", 400);
        exchange(HttpMethod.POST, actionPath(fresh(), "queue-release"), KEY, "{" + op + ",\"requestId\":\"" + fresh() + "\",\"signerRole\":\"ADMIN\"}", 400);
    }

    @Test
    void anUnknownCampaignIsNotFound() {
        exchange(HttpMethod.GET, "/api/v1/avalanche/campaigns/" + fresh(), null, null, 404);
    }
}
