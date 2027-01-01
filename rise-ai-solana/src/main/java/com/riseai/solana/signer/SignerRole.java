package com.riseai.solana.signer;

/** The platform wallets. The guardian, the co-signer and the beneficiary sign in their own wallets, never here. */
public enum SignerRole {
    OPERATOR,
    APPROVER
}
