package com.riseai.solana.config;

import com.riseai.solana.cluster.SolanaCluster;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.net.URI;
import java.time.Duration;
import java.util.List;

@ConfigurationProperties(prefix = "solana")
public record SolanaProperties(SolanaCluster cluster, Rpc rpc, String deploymentManifest, Signers signers, Duration reconcileInterval,
                               String internalApiKey) {

    public record Rpc(List<URI> urls, Duration timeout) {

        /** An RPC URL can carry an API key, so it never reaches a log through this record. */
        @Override
        public String toString() {
            return "Rpc[endpoints=" + (urls == null ? 0 : urls.size()) + "]";
        }
    }

    public record Signers(String operatorKeypair, String approverKeypair) {
    }

    @Override
    public String toString() {
        return "SolanaProperties[cluster=" + cluster + ", rpc=" + rpc + "]";
    }
}
