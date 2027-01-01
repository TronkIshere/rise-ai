package com.riseai.solana.rpc;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.riseai.solana.cluster.SolanaCluster;
import com.riseai.solana.config.SolanaProperties;
import org.p2p.solanaj.core.PublicKey;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

/**
 * Solana JSON-RPC. Each endpoint must prove its cluster with its genesis hash before the first call, and the next endpoint is
 * used only when the previous one cannot be reached. Public RPC endpoints balance over many nodes, so every read and preflight
 * asks for a node that has already seen the latest slot this gateway observed.
 */
@Component
public class SolanaRpc {

    private static final int ATTEMPTS = 5;
    private static final int MIN_CONTEXT_SLOT_NOT_REACHED = -32016;
    private static final String COMMITMENT = "confirmed";

    private final SolanaCluster cluster;
    private final List<URI> endpoints;
    private final Duration timeout;
    private final ObjectMapper json;
    private final HttpClient http;
    private final Set<URI> verified = ConcurrentHashMap.newKeySet();
    private final AtomicLong observedSlot = new AtomicLong();

    public SolanaRpc(SolanaProperties properties, ObjectMapper json) {
        if (properties.rpc().urls() == null || properties.rpc().urls().isEmpty()) {
            throw new IllegalStateException("solana.rpc.urls needs at least one endpoint");
        }
        this.cluster = properties.cluster();
        this.endpoints = properties.rpc().urls();
        this.timeout = properties.rpc().timeout();
        this.json = json;
        this.http = HttpClient.newBuilder().connectTimeout(timeout).build();
    }

    public record Blockhash(String hash, long lastValidBlockHeight) {
    }

    public record FinalizedBlock(long slot, long height) {
    }

    /** {@code status} is null while the cluster does not know the signature. */
    public record SignatureStatus(String status, long slot, JsonNode error) {
    }

    public record SignatureStatuses(long contextSlot, List<SignatureStatus> statuses) {
    }

    public record ChainAccount(PublicKey owner, boolean executable, byte[] data) {
    }

    /** Identifies the chain itself, so a reset local validator never inherits the previous chain's transactions. */
    public String genesisHash() {
        return call("getGenesisHash").asText();
    }

    public void observeSlot(long slot) {
        observedSlot.accumulateAndGet(slot, Math::max);
    }

    public Blockhash latestBlockhash() {
        JsonNode value = call("getLatestBlockhash", Map.of("commitment", COMMITMENT)).path("value");
        return new Blockhash(value.path("blockhash").asText(), value.path("lastValidBlockHeight").asLong());
    }

    public FinalizedBlock finalizedBlock() {
        JsonNode info = call("getEpochInfo", Map.of("commitment", "finalized"));
        return new FinalizedBlock(info.path("absoluteSlot").asLong(), info.path("blockHeight").asLong());
    }

    /** Runs the preflight simulation first, so a transaction the program would refuse is never broadcast. */
    public void sendTransaction(String base64) {
        call("sendTransaction", base64, Map.of("encoding", "base64", "preflightCommitment", COMMITMENT, "minContextSlot", observedSlot.get()));
    }

    public SignatureStatuses signatureStatuses(List<String> signatures) {
        JsonNode result = call("getSignatureStatuses", signatures, Map.of("searchTransactionHistory", true));
        List<SignatureStatus> statuses = new ArrayList<>();
        for (JsonNode status : result.path("value")) {
            statuses.add(status.isNull() ? null
                    : new SignatureStatus(status.path("confirmationStatus").asText(), status.path("slot").asLong(), status.path("err")));
        }
        if (statuses.size() != signatures.size()) {
            throw new RpcException("Solana RPC returned " + statuses.size() + " statuses for " + signatures.size() + " signatures");
        }
        return new SignatureStatuses(result.path("context").path("slot").asLong(), statuses);
    }

    /** All accounts at one slot; a missing account is null. */
    public List<ChainAccount> accounts(PublicKey... addresses) {
        List<String> keys = List.of(addresses).stream().map(PublicKey::toBase58).toList();
        JsonNode result = call("getMultipleAccounts", keys,
                Map.of("encoding", "base64", "commitment", COMMITMENT, "minContextSlot", observedSlot.get()));
        List<ChainAccount> accounts = new ArrayList<>();
        for (JsonNode account : result.path("value")) {
            accounts.add(account.isNull() ? null : new ChainAccount(new PublicKey(account.path("owner").asText()),
                    account.path("executable").asBoolean(), Base64.getDecoder().decode(account.path("data").path(0).asText())));
        }
        return accounts;
    }

    private JsonNode call(String method, Object... params) {
        RpcException last = null;
        for (URI endpoint : endpoints) {
            try {
                verifyCluster(endpoint);
                return send(endpoint, method, params);
            } catch (Unreachable e) {
                last = e;
            }
        }
        throw last;
    }

    private void verifyCluster(URI endpoint) {
        if (verified.contains(endpoint)) {
            return;
        }
        if (!cluster.accepts(send(endpoint, "getGenesisHash").asText())) {
            throw new RpcException("RPC endpoint " + endpoint.getHost() + " does not serve " + cluster);
        }
        verified.add(endpoint);
    }

    private JsonNode send(URI endpoint, String method, Object... params) {
        for (int attempt = 1; ; attempt++) {
            HttpResponse<byte[]> response;
            try {
                byte[] body = json.writeValueAsBytes(Map.of("jsonrpc", "2.0", "id", 1, "method", method, "params", params));
                response = http.send(HttpRequest.newBuilder(endpoint).timeout(timeout).header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofByteArray(body)).build(), HttpResponse.BodyHandlers.ofByteArray());
            } catch (IOException e) {
                throw new Unreachable(endpoint, e.getClass().getSimpleName());
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new RpcException("Interrupted while calling the Solana RPC");
            }
            JsonNode reply = parse(response.body());
            boolean nodeBehind = reply.path("error").path("code").asInt() == MIN_CONTEXT_SLOT_NOT_REACHED;
            if ((response.statusCode() == 429 || nodeBehind) && attempt < ATTEMPTS) {
                pause(Duration.ofMillis(500L * attempt));
                continue;
            }
            if (reply.hasNonNull("error") && reply.path("error").isObject()) {
                throw new RpcErrorException(reply.path("error"));
            }
            if (response.statusCode() != 200 || !reply.has("result")) {
                throw new Unreachable(endpoint, "HTTP " + response.statusCode());
            }
            return reply.path("result");
        }
    }

    private JsonNode parse(byte[] body) {
        try {
            return json.readTree(body);
        } catch (IOException e) {
            return json.createObjectNode();
        }
    }

    private static void pause(Duration duration) {
        try {
            Thread.sleep(duration);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new RpcException("Interrupted while waiting for the Solana RPC");
        }
    }

    private static final class Unreachable extends RpcException {
        Unreachable(URI endpoint, String reason) {
            super("Solana RPC " + endpoint.getHost() + " unreachable: " + reason);
        }
    }
}
