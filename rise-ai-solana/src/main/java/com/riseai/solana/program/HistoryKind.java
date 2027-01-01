package com.riseai.solana.program;

/** The off-chain histories whose Merkle roots are anchored. The order matches the program's enum. */
public enum HistoryKind {
    LEDGER,
    AUDIT,
    FINDINGS
}
