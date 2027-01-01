package com.riseai.solana.program;

import com.riseai.solana.rpc.RpcException;
import com.riseai.solana.rpc.SolanaRpc;
import com.riseai.solana.rpc.SolanaRpc.ChainAccount;
import org.p2p.solanaj.core.PublicKey;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Reads and decodes the program's accounts. Field order follows onchain/programs/campaign-escrow/src/state.rs. */
public final class ProgramAccounts {

    private static final PublicKey CLOCK = new PublicKey("SysvarC1ock11111111111111111111111111111111");
    private static final int CLOCK_UNIX_TIMESTAMP = 32;
    private static final int DISCRIMINATOR = 8;

    private final SolanaRpc rpc;
    private final ProgramIdl idl;
    private final ProgramAddresses addresses;

    public ProgramAccounts(SolanaRpc rpc, ProgramIdl idl, ProgramAddresses addresses) {
        this.rpc = rpc;
        this.idl = idl;
        this.addresses = addresses;
    }

    public record Config(PublicKey admin, PublicKey operator, PublicKey approver, PublicKey guardian, PublicKey coSigner, PublicKey mint,
                         long minReleaseDelay, long totalHeld, boolean paused, ReserveAttestation reserves) {
    }

    /** A period of zero means the guardian has never attested. */
    public record ReserveAttestation(long period, long attestedAt, PublicKey attester, long bankBalance, long heldAtAttestation,
                                     byte[] statementHash) {
    }

    public record Campaign(EscrowStatus status, PublicKey beneficiary, long releaseDelay, long confirmed, long available, long reserved,
                           long refundReserved, long disbursed, long refunded, long adjustmentCredits, long adjustmentDebits,
                           List<Milestone> milestones) {
    }

    public record Milestone(UUID id, long planned, long reserved, long released, int openDisputes, int openDonorDisputes, int openHolds,
                            int acceptedEvidence) {
    }

    public record Reservation(UUID milestoneId, String status, long amount, PublicKey coSigner, long coSignedAt, long releaseAt,
                              byte[] bankReferenceHash, long payoutRecordedAt, long receiptConfirmedAt) {
    }

    public record DonorDispute(boolean open, long openedAt, long expiresAt) {
    }

    /** Read at one slot together with the cluster's clock, so "expired" means what the program would say. */
    public record DonorDisputeSnapshot(Optional<DonorDispute> dispute, long observedAt) {
    }

    public record HistoryAnchor(long count, byte[] root, long recordCount, long anchoredAt) {
    }

    private static final List<String> RESERVATION_STATUS = List.of("RESERVED", "QUEUED", "RELEASED", "CANCELLED");

    public Optional<Config> config() {
        return read(addresses.config(), "Config").map(in -> new Config(in.key(), in.key(), in.key(), in.key(), in.key(), in.key(), in.i64(),
                in.i64(), in.bool(), new ReserveAttestation(in.i64(), in.i64(), in.key(), in.i64(), in.i64(), in.bytes(32))));
    }

    public Optional<Campaign> campaign(UUID campaign) {
        return read(addresses.campaign(campaign), "Campaign").map(in -> {
            in.uuid();
            EscrowStatus status = EscrowStatus.values()[in.u8()];
            PublicKey beneficiary = in.key();
            long releaseDelay = in.i64();
            long[] amounts = new long[8];
            Arrays.setAll(amounts, i -> in.i64());
            in.u8();
            List<Milestone> milestones = new ArrayList<>();
            for (int remaining = in.length(); remaining > 0; remaining--) {
                milestones.add(new Milestone(in.uuid(), in.i64(), in.i64(), in.i64(), in.u16(), in.u16(), in.u16(), in.u16()));
            }
            return new Campaign(status, beneficiary, releaseDelay, amounts[0], amounts[1], amounts[2], amounts[3], amounts[4], amounts[5],
                    amounts[6], amounts[7], milestones);
        });
    }

    public Optional<Reservation> reservation(UUID campaign, UUID request) {
        return read(addresses.reservation(campaign, request), "Reservation").map(in -> {
            in.key();
            in.uuid();
            UUID milestone = in.uuid();
            String status = RESERVATION_STATUS.get(in.u8());
            long amount = in.i64();
            in.key();
            return new Reservation(milestone, status, amount, in.key(), in.i64(), in.i64(), in.bytes(32), in.i64(), in.i64());
        });
    }

    public DonorDisputeSnapshot donorDispute(UUID campaign, UUID donation, UUID milestone) {
        List<ChainAccount> accounts = rpc.accounts(addresses.donorDispute(campaign, donation, milestone), CLOCK);
        long now = new Borsh.Reader(accounts.get(1).data(), CLOCK_UNIX_TIMESTAMP).i64();
        return new DonorDisputeSnapshot(decode(accounts.get(0), "DonorDispute").map(in -> {
            in.key();
            in.uuid();
            in.uuid();
            return new DonorDispute(in.bool(), in.i64(), in.i64());
        }), now);
    }

    public Optional<HistoryAnchor> historyAnchor(HistoryKind kind) {
        return read(addresses.historyAnchor(kind), "HistoryAnchor").map(in -> {
            in.u8();
            return new HistoryAnchor(in.i64(), in.bytes(32), in.i64(), in.i64());
        });
    }

    private Optional<Borsh.Reader> read(PublicKey address, String type) {
        return decode(rpc.accounts(address).get(0), type);
    }

    private Optional<Borsh.Reader> decode(ChainAccount account, String type) {
        // Anyone can send lamports to an address before the program creates it; such an account holds no record yet.
        if (account == null || account.owner().equals(ProgramAddresses.SYSTEM)) {
            return Optional.empty();
        }
        byte[] data = account.data();
        if (!account.owner().equals(addresses.programId()) || data.length < DISCRIMINATOR
                || !Arrays.equals(Arrays.copyOf(data, DISCRIMINATOR), idl.account(type))) {
            throw new RpcException("The chain returned something other than a " + type + " account");
        }
        return Optional.of(new Borsh.Reader(data, DISCRIMINATOR));
    }
}
