package com.riseai.solana.program;

import org.p2p.solanaj.core.AccountMeta;
import org.p2p.solanaj.core.PublicKey;
import org.p2p.solanaj.core.TransactionInstruction;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/** Builds the platform's instructions. Accounts follow the order of the program's `#[derive(Accounts)]` structs. */
public final class ProgramInstructions {

    private final ProgramIdl idl;
    private final ProgramAddresses addresses;

    public ProgramInstructions(ProgramIdl idl, ProgramAddresses addresses) {
        this.idl = idl;
        this.addresses = addresses;
    }

    public record MilestonePlan(UUID id, long planned) {
    }

    public TransactionInstruction openCampaign(PublicKey operator, UUID campaign, PublicKey beneficiary, long target, long releaseDelay,
                                               List<MilestonePlan> milestones) {
        Borsh.Writer data = data("open_campaign").uuid(campaign).key(beneficiary).i64(target).i64(releaseDelay).length(milestones.size());
        milestones.forEach(milestone -> data.uuid(milestone.id()).i64(milestone.planned()));
        return new Accounts().payer(operator).read(addresses.config()).write(addresses.campaign(campaign)).system().build(data);
    }

    public TransactionInstruction changeCampaignStatus(PublicKey operator, UUID campaign, EscrowStatus status) {
        return new Accounts().signer(operator).read(addresses.config()).write(addresses.campaign(campaign))
                .build(data("change_campaign_status").u8(status.ordinal()));
    }

    public TransactionInstruction recordContribution(PublicKey operator, UUID campaign, UUID donation, long amount, byte[] disputeRoot) {
        return new Accounts().payer(operator).write(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.contribution(campaign, donation)).supply().system()
                .build(data("record_contribution").uuid(donation).i64(amount).bytes(disputeRoot));
    }

    public TransactionInstruction anchorEvidence(PublicKey operator, UUID campaign, UUID milestone, UUID evidence, byte[] contentHash) {
        return new Accounts().payer(operator).read(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.evidence(campaign, evidence)).write(addresses.evidenceHash(contentHash)).system()
                .build(data("anchor_evidence").uuid(milestone).uuid(evidence).bytes(contentHash));
    }

    public TransactionInstruction decideEvidence(PublicKey operator, UUID campaign, UUID evidence, boolean accepted) {
        return new Accounts().signer(operator).read(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.evidence(campaign, evidence)).build(data("decide_evidence").bool(accepted));
    }

    public TransactionInstruction openDispute(PublicKey operator, UUID campaign, UUID milestone, UUID dispute) {
        return new Accounts().payer(operator).read(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.dispute(campaign, dispute)).system().build(data("open_dispute").uuid(milestone).uuid(dispute));
    }

    public TransactionInstruction closeDispute(PublicKey operator, UUID campaign, UUID dispute) {
        return new Accounts().signer(operator).read(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.dispute(campaign, dispute)).build(data("close_dispute"));
    }

    public TransactionInstruction openDonorDispute(PublicKey payer, UUID campaign, UUID donation, UUID milestone, byte[] milestoneSecret,
                                                   int leafIndex, List<byte[]> proof) {
        Borsh.Writer data = data("open_donor_dispute").uuid(milestone).bytes(milestoneSecret).u8(leafIndex).length(proof.size());
        proof.forEach(data::bytes);
        return new Accounts().payer(payer).write(addresses.campaign(campaign)).read(addresses.contribution(campaign, donation))
                .write(addresses.donorDispute(campaign, donation, milestone)).system().build(data);
    }

    public TransactionInstruction reserveFunds(PublicKey operator, UUID campaign, UUID milestone, UUID request, long amount) {
        return new Accounts().payer(operator).read(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.reservation(campaign, request)).system()
                .build(data("reserve_funds").uuid(milestone).uuid(request).i64(amount));
    }

    public TransactionInstruction cancelReservation(PublicKey operator, UUID campaign, UUID request) {
        return operateReservation(operator, campaign, request, data("cancel_reservation"));
    }

    public TransactionInstruction recordPayout(PublicKey operator, UUID campaign, UUID request, byte[] bankReferenceHash) {
        return operateReservation(operator, campaign, request, data("record_payout").bytes(bankReferenceHash));
    }

    public TransactionInstruction queueRelease(PublicKey approver, UUID campaign, UUID request) {
        return operateReservation(approver, campaign, request, data("queue_release"));
    }

    private TransactionInstruction operateReservation(PublicKey signer, UUID campaign, UUID request, Borsh.Writer data) {
        return new Accounts().signer(signer).read(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.reservation(campaign, request)).build(data);
    }

    public TransactionInstruction executeRelease(PublicKey payer, UUID campaign, UUID request, PublicKey beneficiary) {
        return new Accounts().payer(payer).write(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.reservation(campaign, request)).read(beneficiary).write(addresses.tokenAccount(beneficiary))
                .read(addresses.mint()).write(addresses.vault()).read(ProgramAddresses.TOKEN_2022).read(ProgramAddresses.ASSOCIATED_TOKEN)
                .system().build(data("execute_release"));
    }

    public TransactionInstruction reserveRefund(PublicKey operator, UUID campaign, UUID donation, UUID refund, long amount) {
        return new Accounts().payer(operator).read(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.contribution(campaign, donation)).write(addresses.refund(campaign, refund)).system()
                .build(data("reserve_refund").uuid(refund).i64(amount));
    }

    public TransactionInstruction releaseRefundReservation(PublicKey operator, UUID campaign, UUID donation, UUID refund) {
        return new Accounts().signer(operator).read(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.contribution(campaign, donation)).write(addresses.refund(campaign, refund))
                .build(data("release_refund_reservation"));
    }

    public TransactionInstruction recordRefund(PublicKey approver, UUID campaign, UUID donation, UUID refund) {
        return new Accounts().signer(approver).write(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.contribution(campaign, donation)).write(addresses.refund(campaign, refund)).supply()
                .build(data("record_refund"));
    }

    public TransactionInstruction recordSettlementRefund(PublicKey approver, UUID campaign, UUID settlement, UUID donation, long amount) {
        return new Accounts().payer(approver).write(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.contribution(campaign, donation)).write(addresses.settlement(campaign, settlement, donation)).supply().system()
                .build(data("record_settlement_refund").uuid(settlement).i64(amount));
    }

    public TransactionInstruction recordAdjustment(PublicKey approver, UUID campaign, UUID adjustment, boolean credit, long amount) {
        return new Accounts().payer(approver).write(addresses.config()).write(addresses.campaign(campaign))
                .write(addresses.adjustment(campaign, adjustment)).supply().system()
                .build(data("record_adjustment").uuid(adjustment).bool(credit).i64(amount));
    }

    public TransactionInstruction anchorHistory(PublicKey operator, HistoryKind kind, byte[] root, byte[] previousRoot, long recordCount) {
        return new Accounts().payer(operator).read(addresses.config()).write(addresses.historyAnchor(kind)).system()
                .build(data("anchor_history").u8(kind.ordinal()).bytes(root).bytes(previousRoot).i64(recordCount));
    }

    private Borsh.Writer data(String instruction) {
        return new Borsh.Writer().bytes(idl.instruction(instruction));
    }

    private final class Accounts {
        private final List<AccountMeta> metas = new ArrayList<>();

        private Accounts add(PublicKey key, boolean signer, boolean writable) {
            metas.add(new AccountMeta(key, signer, writable));
            return this;
        }

        /** Signs and pays the rent of an account the instruction creates. */
        Accounts payer(PublicKey key) {
            return add(key, true, true);
        }

        Accounts signer(PublicKey key) {
            return add(key, true, false);
        }

        Accounts read(PublicKey key) {
            return add(key, false, false);
        }

        Accounts write(PublicKey key) {
            return add(key, false, true);
        }

        /** What an instruction needs to mint into or burn from the vault. */
        Accounts supply() {
            return write(addresses.mint()).write(addresses.vault()).read(ProgramAddresses.TOKEN_2022);
        }

        Accounts system() {
            return read(ProgramAddresses.SYSTEM);
        }

        TransactionInstruction build(Borsh.Writer data) {
            return new TransactionInstruction(addresses.programId(), metas, data.toBytes());
        }
    }
}
