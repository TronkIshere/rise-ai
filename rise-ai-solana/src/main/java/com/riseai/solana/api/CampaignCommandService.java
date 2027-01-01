package com.riseai.solana.api;

import com.riseai.solana.program.EscrowProgram;
import com.riseai.solana.program.EscrowStatus;
import com.riseai.solana.program.HistoryKind;
import com.riseai.solana.program.ProgramInstructions;
import com.riseai.solana.program.ProgramInstructions.MilestonePlan;
import com.riseai.solana.signer.PlatformSigners;
import com.riseai.solana.signer.SignerRole;
import com.riseai.solana.transaction.TransactionRecord;
import com.riseai.solana.transaction.TransactionService;
import org.p2p.solanaj.core.PublicKey;
import org.p2p.solanaj.core.TransactionInstruction;
import org.springframework.stereotype.Service;

import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import java.util.function.Function;
import java.util.regex.Pattern;
import java.util.stream.IntStream;

/**
 * Turns one backend command into one program instruction. The action decides which wallet signs, never the caller, and every
 * action that moves money out needs the approver. The program enforces the rules; the backend decides who may ask.
 */
@Service
public class CampaignCommandService {

    private static final Pattern HASH = Pattern.compile("0x[0-9a-fA-F]{64}");
    private static final int MAX_MILESTONES = 32;
    private static final int MAX_PROOF_LENGTH = 5;

    private final EscrowProgram program;
    private final PlatformSigners signers;
    private final TransactionService transactions;

    public CampaignCommandService(EscrowProgram program, PlatformSigners signers, TransactionService transactions) {
        this.program = program;
        this.signers = signers;
        this.transactions = transactions;
    }

    public TransactionRecord execute(UUID campaign, String action, CommandRequest r) {
        ProgramInstructions program = this.program.instructions();
        return switch (action) {
            case "open" -> operator(r, key -> program.openCampaign(key, campaign, address(r.beneficiary()), amount(r.target(), "target"),
                    required(r.releaseDelay(), "releaseDelay"), milestones(r)));
            case "status" -> operator(r, key -> program.changeCampaignStatus(key, campaign, EscrowStatus.valueOf(required(r.status(), "status"))));
            case "contribution" -> operator(r, key -> program.recordContribution(key, campaign, required(r.donationId(), "donationId"),
                    amount(r.amount(), "amount"), r.disputeRoot() == null ? new byte[32] : hash(r.disputeRoot(), "disputeRoot")));
            case "anchor-evidence" -> operator(r, key -> program.anchorEvidence(key, campaign, required(r.milestoneId(), "milestoneId"),
                    required(r.evidenceId(), "evidenceId"), hash(r.contentHash(), "contentHash")));
            case "decide-evidence" -> operator(r, key -> program.decideEvidence(key, campaign, required(r.evidenceId(), "evidenceId"),
                    required(r.accepted(), "accepted")));
            case "open-dispute" -> operator(r, key -> program.openDispute(key, campaign, required(r.milestoneId(), "milestoneId"),
                    required(r.disputeId(), "disputeId")));
            case "close-dispute" -> operator(r, key -> program.closeDispute(key, campaign, required(r.disputeId(), "disputeId")));
            case "reserve" -> operator(r, key -> program.reserveFunds(key, campaign, required(r.milestoneId(), "milestoneId"),
                    required(r.requestId(), "requestId"), amount(r.amount(), "amount")));
            case "cancel-reservation" -> operator(r, key -> program.cancelReservation(key, campaign, required(r.requestId(), "requestId")));
            case "reserve-refund" -> operator(r, key -> program.reserveRefund(key, campaign, required(r.donationId(), "donationId"),
                    required(r.refundId(), "refundId"), amount(r.amount(), "amount")));
            case "release-refund-reservation" -> operator(r, key -> program.releaseRefundReservation(key, campaign,
                    required(r.donationId(), "donationId"), required(r.refundId(), "refundId")));
            case "record-payout" -> operator(r, key -> program.recordPayout(key, campaign, required(r.requestId(), "requestId"),
                    hash(r.bankReferenceHash(), "bankReferenceHash")));
            case "queue-release" -> approver(r, key -> program.queueRelease(key, campaign, required(r.requestId(), "requestId")));
            case "record-refund" -> approver(r, key -> program.recordRefund(key, campaign, required(r.donationId(), "donationId"),
                    required(r.refundId(), "refundId")));
            case "settlement-refund" -> approver(r, key -> program.recordSettlementRefund(key, campaign,
                    required(r.settlementId(), "settlementId"), required(r.donationId(), "donationId"), amount(r.amount(), "amount")));
            case "adjustment" -> approver(r, key -> program.recordAdjustment(key, campaign, required(r.adjustmentId(), "adjustmentId"),
                    required(r.credit(), "credit"), amount(r.amount(), "amount")));
            // Anyone may send these two; the operator only pays the fee and the rent.
            case "execute-release" -> operator(r, key -> program.executeRelease(key, campaign, required(r.requestId(), "requestId"), beneficiary(campaign)));
            case "donor-dispute" -> operator(r, key -> program.openDonorDispute(key, campaign, required(r.donationId(), "donationId"),
                    required(r.milestoneId(), "milestoneId"), hash(r.milestoneSecret(), "milestoneSecret"),
                    required(r.leafIndex(), "leafIndex"), proof(r.proof())));
            default -> throw new ApiException(400, "UNKNOWN_ACTION", "unknown action " + action);
        };
    }

    public TransactionRecord anchor(HistoryKind kind, String operationKey, String root, String previousRoot, Long recordCount) {
        return submit(operationKey, SignerRole.OPERATOR, key -> program.instructions().anchorHistory(key, kind, hash(root, "root"),
                hash(previousRoot, "previousRoot"), amount(recordCount, "recordCount")));
    }

    private TransactionRecord operator(CommandRequest request, Function<PublicKey, TransactionInstruction> instruction) {
        return submit(request.operationKey(), SignerRole.OPERATOR, instruction);
    }

    private TransactionRecord approver(CommandRequest request, Function<PublicKey, TransactionInstruction> instruction) {
        return submit(request.operationKey(), SignerRole.APPROVER, instruction);
    }

    private TransactionRecord submit(String operationKey, SignerRole role, Function<PublicKey, TransactionInstruction> instruction) {
        if (!signers.available()) {
            throw new ApiException(409, "SIGNER_UNAVAILABLE", "this gateway is read-only");
        }
        return transactions.submit(required(operationKey, "operationKey"), role, instruction.apply(signers.get(role).getPublicKey()));
    }

    private PublicKey beneficiary(UUID campaign) {
        return program.accounts().campaign(campaign)
                .orElseThrow(() -> new ApiException(404, "CAMPAIGN_NOT_FOUND", "no escrow for this campaign")).beneficiary();
    }

    private static List<MilestonePlan> milestones(CommandRequest r) {
        List<UUID> ids = required(r.milestoneIds(), "milestoneIds");
        List<Long> planned = required(r.plannedAmounts(), "plannedAmounts");
        if (ids.size() != planned.size() || ids.isEmpty() || ids.size() > MAX_MILESTONES) {
            throw invalid("milestoneIds and plannedAmounts must have the same 1 to " + MAX_MILESTONES + " entries");
        }
        return IntStream.range(0, ids.size())
                .mapToObj(i -> new MilestonePlan(required(ids.get(i), "milestoneIds"), amount(planned.get(i), "plannedAmounts"))).toList();
    }

    private static List<byte[]> proof(List<String> proof) {
        if (required(proof, "proof").size() > MAX_PROOF_LENGTH) {
            throw invalid("proof may hold at most " + MAX_PROOF_LENGTH + " hashes");
        }
        return proof.stream().map(node -> hash(node, "proof")).toList();
    }

    private static PublicKey address(String value) {
        try {
            return new PublicKey(required(value, "beneficiary"));
        } catch (RuntimeException e) {
            throw invalid("beneficiary must be a Solana address");
        }
    }

    private static byte[] hash(String value, String field) {
        if (value == null || !HASH.matcher(value).matches()) {
            throw invalid(field + " must be 0x and 64 hex digits");
        }
        return HexFormat.of().parseHex(value.substring(2));
    }

    private static long amount(Long value, String field) {
        if (required(value, field) <= 0) {
            throw invalid(field + " must be positive");
        }
        return value;
    }

    private static <T> T required(T value, String field) {
        if (value == null) {
            throw invalid(field + " is required");
        }
        return value;
    }

    private static ApiException invalid(String message) {
        return new ApiException(400, "INVALID_REQUEST", message);
    }
}
