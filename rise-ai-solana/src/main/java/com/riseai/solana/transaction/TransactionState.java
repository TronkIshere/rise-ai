package com.riseai.solana.transaction;

/** SIGNED means stored but not known to be broadcast; only FINALIZED and FAILED never change again. */
public enum TransactionState {
    SIGNED,
    SUBMITTED,
    CONFIRMED,
    FINALIZED,
    FAILED
}
