package com.riseai.configuration;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.net.URI;
import java.time.Duration;

/**
 * Used only with rise.escrow.engine=solana. The default engine is simulated and never contacts a chain gateway.
 * publicRpcUrl is a Solana RPC that does not belong to the gateway: the backend reads it for the public activity check and browsers
 * send wallet transactions through it, so it must not contain a private API key. explorerTxUrl is a template with {id}.
 */
@ConfigurationProperties(prefix = "rise.solana")
public record SolanaEscrowProperties(URI gatewayUrl, String internalApiKey, String beneficiaryAddress, Duration releaseDelay,
                                     Duration connectTimeout, Duration readTimeout, Duration retryInterval, Integer batchSize,
                                     Duration anchorLag, String explorerTxUrl, URI publicRpcUrl, Duration reservesMaxAge) {
    public SolanaEscrowProperties {
        anchorLag = anchorLag == null ? Duration.ofMinutes(1) : anchorLag;
        explorerTxUrl = explorerTxUrl == null || explorerTxUrl.isBlank() ? "https://explorer.solana.com/tx/{id}?cluster=devnet" : explorerTxUrl;
        gatewayUrl = gatewayUrl == null ? URI.create("http://localhost:8082") : gatewayUrl;
        releaseDelay = releaseDelay == null ? Duration.ofHours(24) : releaseDelay;
        connectTimeout = connectTimeout == null ? Duration.ofSeconds(2) : connectTimeout;
        readTimeout = readTimeout == null ? Duration.ofSeconds(30) : readTimeout;
        retryInterval = retryInterval == null ? Duration.ofSeconds(15) : retryInterval;
        batchSize = batchSize == null || batchSize < 1 ? 200 : batchSize;
        publicRpcUrl = publicRpcUrl == null ? URI.create("https://api.devnet.solana.com") : publicRpcUrl;
        reservesMaxAge = reservesMaxAge == null ? Duration.ofDays(7) : reservesMaxAge;
    }

    public String explorerTx(String signature) {
        return signature == null ? null : explorerTxUrl.replace("{id}", signature);
    }

    public String explorerAddressUrl() {
        return explorerTxUrl.replace("/tx/", "/address/");
    }
}
