package com.riseai.solana.program;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.p2p.solanaj.core.PublicKey;
import org.p2p.solanaj.core.TransactionInstruction;

import java.io.IOException;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import java.util.stream.StreamSupport;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.params.provider.Arguments.arguments;

/** Every instruction the gateway builds must match the interface `anchor build` generated from the program. */
class ProgramInstructionsTest {

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final JsonNode IDL = idl();
    private static final PublicKey SIGNER = new PublicKey("SysvarC1ock11111111111111111111111111111111");
    private static final PublicKey MINT = new PublicKey("SysvarRent111111111111111111111111111111111");
    private static final UUID A = UUID.fromString("103b2ec4-2940-49cb-9464-5016683a8b53");
    private static final UUID B = UUID.fromString("498e4119-6b22-439e-8a16-5302a5673afc");
    private static final byte[] HASH = new byte[32];

    static Stream<Arguments> instructions() {
        ProgramInstructions build = new ProgramInstructions(new ProgramIdl(JSON),
                new ProgramAddresses(new PublicKey(IDL.path("address").asText()), MINT));
        return Map.ofEntries(
                Map.entry("open_campaign", build.openCampaign(SIGNER, A, MINT, 5, 6, List.of(new ProgramInstructions.MilestonePlan(B, 5)))),
                Map.entry("change_campaign_status", build.changeCampaignStatus(SIGNER, A, EscrowStatus.values()[1])),
                Map.entry("record_contribution", build.recordContribution(SIGNER, A, B, 5, HASH)),
                Map.entry("anchor_evidence", build.anchorEvidence(SIGNER, A, B, A, HASH)),
                Map.entry("decide_evidence", build.decideEvidence(SIGNER, A, B, true)),
                Map.entry("open_dispute", build.openDispute(SIGNER, A, B, A)),
                Map.entry("close_dispute", build.closeDispute(SIGNER, A, B)),
                Map.entry("open_donor_dispute", build.openDonorDispute(SIGNER, A, B, A, HASH, 1, List.of(HASH))),
                Map.entry("reserve_funds", build.reserveFunds(SIGNER, A, B, A, 5)),
                Map.entry("cancel_reservation", build.cancelReservation(SIGNER, A, B)),
                Map.entry("record_payout", build.recordPayout(SIGNER, A, B, HASH)),
                Map.entry("queue_release", build.queueRelease(SIGNER, A, B)),
                Map.entry("execute_release", build.executeRelease(SIGNER, A, B, MINT)),
                Map.entry("reserve_refund", build.reserveRefund(SIGNER, A, B, A, 5)),
                Map.entry("release_refund_reservation", build.releaseRefundReservation(SIGNER, A, B, A)),
                Map.entry("record_refund", build.recordRefund(SIGNER, A, B, A)),
                Map.entry("record_settlement_refund", build.recordSettlementRefund(SIGNER, A, B, A, 5)),
                Map.entry("record_adjustment", build.recordAdjustment(SIGNER, A, B, true, 5)),
                Map.entry("anchor_history", build.anchorHistory(SIGNER, HistoryKind.values()[0], HASH, HASH, 5))
        ).entrySet().stream().map(entry -> arguments(entry.getKey(), entry.getValue()));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("instructions")
    void matchesTheProgramInterface(String name, TransactionInstruction built) {
        JsonNode expected = named("instructions", name);
        assertThat(built.getKeys()).extracting(meta -> List.of(meta.isSigner(), meta.isWritable())).containsExactlyElementsOf(
                stream(expected.path("accounts")).map(account -> List.of(account.path("signer").asBoolean(), account.path("writable").asBoolean())).toList());
        for (int i = 0; i < built.getKeys().size(); i++) {
            JsonNode address = expected.path("accounts").path(i).path("address");
            if (!address.isMissingNode()) {
                assertThat(built.getKeys().get(i).getPublicKey().toBase58()).isEqualTo(address.asText());
            }
        }
        assertThat(Arrays.copyOf(built.getData(), 8)).isEqualTo(bytes(expected.path("discriminator")));
        assertThat(built.getData().length - 8).isEqualTo(stream(expected.path("args")).mapToInt(arg -> size(arg.path("type"))).sum());
    }

    /** Lists hold one element in these tests. */
    private static int size(JsonNode type) {
        if (type.isTextual()) {
            return switch (type.asText()) {
                case "bool", "u8" -> 1;
                case "u64", "i64" -> 8;
                case "pubkey" -> 32;
                default -> throw new IllegalArgumentException(type.asText());
            };
        }
        if (type.has("array")) {
            return type.path("array").path(1).asInt();
        }
        if (type.has("vec")) {
            return 4 + size(type.path("vec"));
        }
        JsonNode definition = named("types", type.path("defined").path("name").asText()).path("type");
        return definition.path("kind").asText().equals("enum") ? 1
                : stream(definition.path("fields")).mapToInt(field -> size(field.path("type"))).sum();
    }

    private static byte[] bytes(JsonNode numbers) {
        byte[] result = new byte[numbers.size()];
        for (int i = 0; i < result.length; i++) {
            result[i] = (byte) numbers.path(i).asInt();
        }
        return result;
    }

    private static JsonNode named(String section, String name) {
        return stream(IDL.path(section)).filter(item -> item.path("name").asText().equals(name)).findFirst().orElseThrow();
    }

    private static Stream<JsonNode> stream(JsonNode array) {
        return StreamSupport.stream(array.spliterator(), false);
    }

    private static JsonNode idl() {
        try {
            return JSON.readTree(ProgramInstructionsTest.class.getResource("/campaign_escrow.json"));
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }
}
