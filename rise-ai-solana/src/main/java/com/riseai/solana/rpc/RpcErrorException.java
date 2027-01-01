package com.riseai.solana.rpc;

import com.fasterxml.jackson.databind.JsonNode;

/** The node answered with a JSON-RPC error, for example a failed preflight simulation. */
public class RpcErrorException extends RpcException {

    private final transient JsonNode transactionError;

    RpcErrorException(JsonNode error) {
        super("Solana RPC error " + error.path("code").asInt() + ": " + error.path("message").asText());
        this.transactionError = error.path("data").path("err");
    }

    /** The reason a simulated transaction failed, or a missing node when the error is about something else. */
    public JsonNode transactionError() {
        return transactionError;
    }
}
