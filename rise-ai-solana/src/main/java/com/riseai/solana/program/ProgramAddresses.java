package com.riseai.solana.program;

import org.p2p.solanaj.core.PublicKey;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Every account address the program derives. The seeds must match onchain/programs/campaign-escrow/src/constants.rs. */
public record ProgramAddresses(PublicKey programId, PublicKey mint) {

    public static final PublicKey TOKEN_2022 = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
    public static final PublicKey ASSOCIATED_TOKEN = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
    public static final PublicKey SYSTEM = new PublicKey("11111111111111111111111111111111");

    public PublicKey config() {
        return derive("config");
    }

    public PublicKey vault() {
        return derive("vault");
    }

    public PublicKey campaign(UUID campaign) {
        return derive("campaign", Borsh.uuid(campaign));
    }

    public PublicKey contribution(UUID campaign, UUID donation) {
        return record("contribution", campaign, donation);
    }

    public PublicKey evidence(UUID campaign, UUID evidence) {
        return record("evidence", campaign, evidence);
    }

    public PublicKey evidenceHash(byte[] contentHash) {
        return derive("evidence-hash", contentHash);
    }

    public PublicKey dispute(UUID campaign, UUID dispute) {
        return record("dispute", campaign, dispute);
    }

    public PublicKey donorDispute(UUID campaign, UUID donation, UUID milestone) {
        return record("donor-dispute", campaign, donation, milestone);
    }

    public PublicKey reservation(UUID campaign, UUID request) {
        return record("reservation", campaign, request);
    }

    public PublicKey refund(UUID campaign, UUID refund) {
        return record("refund", campaign, refund);
    }

    public PublicKey settlement(UUID campaign, UUID settlement, UUID donation) {
        return record("settlement", campaign, settlement, donation);
    }

    public PublicKey adjustment(UUID campaign, UUID adjustment) {
        return record("adjustment", campaign, adjustment);
    }

    public PublicKey historyAnchor(HistoryKind kind) {
        return derive("history-anchor", new byte[]{(byte) kind.ordinal()});
    }

    public PublicKey tokenAccount(PublicKey owner) {
        return find(List.of(owner.toByteArray(), TOKEN_2022.toByteArray(), mint.toByteArray()), ASSOCIATED_TOKEN);
    }

    private PublicKey record(String prefix, UUID campaign, UUID... ids) {
        byte[][] seeds = new byte[ids.length + 1][];
        seeds[0] = campaign(campaign).toByteArray();
        for (int i = 0; i < ids.length; i++) {
            seeds[i + 1] = Borsh.uuid(ids[i]);
        }
        return derive(prefix, seeds);
    }

    private PublicKey derive(String prefix, byte[]... seeds) {
        List<byte[]> all = new ArrayList<>();
        all.add(prefix.getBytes(StandardCharsets.US_ASCII));
        all.addAll(List.of(seeds));
        return find(all, programId);
    }

    private static PublicKey find(List<byte[]> seeds, PublicKey program) {
        try {
            return PublicKey.findProgramAddress(seeds, program).getAddress();
        } catch (Exception e) {
            throw new IllegalStateException("No program address exists for these seeds", e);
        }
    }
}
