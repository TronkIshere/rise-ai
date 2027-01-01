package com.riseai.solana.cluster;

import java.util.Set;

/** The clusters this gateway may use. A genesis hash identifies a cluster; an RPC URL does not. */
public enum SolanaCluster {
    LOCAL_VALIDATOR,
    DEVNET;

    public static final String DEVNET_GENESIS = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";
    private static final Set<String> PUBLIC_CLUSTERS = Set.of(
            DEVNET_GENESIS,
            "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d", // mainnet-beta
            "4uhcVJyU9pJkvQyS88uRDiswHXSCkY3zQawwpjk2NsNY"); // testnet

    /** A local validator creates its own genesis, so it must differ from every public cluster. */
    public boolean accepts(String genesisHash) {
        return this == DEVNET ? DEVNET_GENESIS.equals(genesisHash) : genesisHash != null && !PUBLIC_CLUSTERS.contains(genesisHash);
    }
}
