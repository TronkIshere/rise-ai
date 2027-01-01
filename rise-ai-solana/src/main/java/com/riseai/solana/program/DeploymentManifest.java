package com.riseai.solana.program;

import com.riseai.solana.cluster.SolanaCluster;

/** The public addresses of one deployment, written by onchain/scripts/initialize.mjs. Never a URL or a key. */
public record DeploymentManifest(SolanaCluster cluster, String programId, String mint, String programVersion, String deployedAt,
                                 String initializeSignature) {
}
