package com.riseai.client;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.riseai.configuration.SolanaEscrowProperties;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Reads the escrow program's transactions from a public Solana RPC, not from the gateway, so the public activity check does not
 * depend on the platform's own records. Read-only and outside any business transaction.
 */
@Component
@ConditionalOnProperty(prefix = "rise.escrow", name = "engine", havingValue = "solana")
public class SolanaActivityClient {
    private static final Pattern SIGNATURE = Pattern.compile("[1-9A-HJ-NP-Za-km-z]{64,88}");
    private static final int CACHED_TRANSACTIONS = 500;
    private static final String INSTRUCTION_LOG = "Program log: Instruction: ";

    private final SolanaEscrowProperties properties;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    /** A finalized transaction never changes, so each one is fetched once. */
    private final Map<String, ProgramTransaction> transactions = Collections.synchronizedMap(new LinkedHashMap<>() {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, ProgramTransaction> eldest) {
            return size() > CACHED_TRANSACTIONS;
        }
    });

    public SolanaActivityClient(SolanaEscrowProperties properties, ObjectMapper objectMapper) {
        this.properties = properties;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder().connectTimeout(properties.connectTimeout()).followRedirects(HttpClient.Redirect.NEVER).build();
    }

    /** method is the program's own instruction name, or null when the program was not called directly. */
    public record ProgramTransaction(String signature, long slot, long blockTime, String feePayer, String method, boolean success,
                                     List<TokenChange> tokenChanges) {
    }

    /** How one wallet's balance of a mint changed, in the token's base units. */
    public record TokenChange(String owner, String mint, long amount) {
    }

    public record Page(List<ProgramTransaction> transactions, String nextPageToken) {
    }

    /** Finalized transactions, newest first. The page token is the last signature of the previous page. Throws when the RPC cannot answer. */
    public Page transactions(String programAddress, int pageSize, String pageToken) {
        if (pageToken != null && !SIGNATURE.matcher(pageToken).matches()) {
            throw new IllegalArgumentException("invalid page token");
        }
        Map<String, Object> options = new LinkedHashMap<>(Map.of("limit", pageSize, "commitment", "finalized"));
        if (pageToken != null) {
            options.put("before", pageToken);
        }
        List<ProgramTransaction> page = new ArrayList<>();
        for (JsonNode entry : call("getSignaturesForAddress", programAddress, options)) {
            String signature = entry.path("signature").asText();
            ProgramTransaction transaction = transactions.get(signature);
            if (transaction == null) {
                transaction = transaction(signature, programAddress);
                transactions.put(signature, transaction);
            }
            page.add(transaction);
        }
        return new Page(page, page.size() == pageSize ? page.getLast().signature() : null);
    }

    private ProgramTransaction transaction(String signature, String programAddress) {
        JsonNode json = call("getTransaction", signature, Map.of("encoding", "jsonParsed", "commitment", "finalized", "maxSupportedTransactionVersion", 0));
        if (!json.isObject()) {
            throw new IllegalStateException("The RPC does not hold a transaction it listed");
        }
        JsonNode meta = json.path("meta");
        return new ProgramTransaction(signature, json.path("slot").asLong(), json.path("blockTime").asLong(),
                json.path("transaction").path("message").path("accountKeys").path(0).path("pubkey").asText(null), method(meta.path("logMessages"), programAddress),
                meta.path("err").isNull(), tokenChanges(meta));
    }

    /** Anchor logs the instruction name right after the program is entered, so only the line that follows that entry is trusted. */
    private static String method(JsonNode logs, String programAddress) {
        for (int i = 0; i + 1 < logs.size(); i++) {
            String next = logs.path(i + 1).asText();
            if (logs.path(i).asText().equals("Program " + programAddress + " invoke [1]") && next.startsWith(INSTRUCTION_LOG)) {
                String name = next.substring(INSTRUCTION_LOG.length());
                return name.isEmpty() ? null : Character.toLowerCase(name.charAt(0)) + name.substring(1);
            }
        }
        return null;
    }

    private static List<TokenChange> tokenChanges(JsonNode meta) {
        Map<List<String>, Long> changes = new LinkedHashMap<>();
        for (JsonNode balance : meta.path("postTokenBalances")) {
            changes.merge(wallet(balance), amount(balance), Long::sum);
        }
        for (JsonNode balance : meta.path("preTokenBalances")) {
            changes.merge(wallet(balance), -amount(balance), Long::sum);
        }
        return changes.entrySet().stream().map(e -> new TokenChange(e.getKey().get(0), e.getKey().get(1), e.getValue())).toList();
    }

    private static List<String> wallet(JsonNode balance) {
        return List.of(balance.path("owner").asText(), balance.path("mint").asText());
    }

    private static long amount(JsonNode balance) {
        return balance.path("uiTokenAmount").path("amount").asLong();
    }

    private JsonNode call(String method, Object... params) {
        HttpResponse<String> response;
        try {
            String body = objectMapper.writeValueAsString(Map.of("jsonrpc", "2.0", "id", 1, "method", method, "params", params));
            response = httpClient.send(HttpRequest.newBuilder(properties.publicRpcUrl()).timeout(properties.readTimeout())
                    .header("Content-Type", "application/json").POST(HttpRequest.BodyPublishers.ofString(body)).build(), HttpResponse.BodyHandlers.ofString());
            JsonNode reply = objectMapper.readTree(response.body());
            if (response.statusCode() != 200 || !reply.has("result")) {
                throw new IllegalStateException("Solana RPC answered HTTP " + response.statusCode());
            }
            return reply.get("result");
        } catch (IOException ex) {
            throw new IllegalStateException("Solana RPC unreachable", ex);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted", ex);
        }
    }
}
