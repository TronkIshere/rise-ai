package com.riseai.solana.api;

import com.riseai.solana.program.EscrowProgram;
import com.riseai.solana.program.HistoryKind;
import com.riseai.solana.program.ProgramAccounts;
import com.riseai.solana.signer.PlatformSigners;
import com.riseai.solana.transaction.TransactionRecord;
import com.riseai.solana.transaction.TransactionRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.HexFormat;
import java.util.UUID;

/** The gateway API. Reads come straight from the chain; every POST needs the internal key. */
@RestController
@RequestMapping("/api/v1/solana")
public class EscrowController {

    private static final long GUARDIAN_HOLD_MAX_SECONDS = 14L * 24 * 60 * 60;

    private final EscrowProgram program;
    private final PlatformSigners signers;
    private final CampaignCommandService commands;
    private final TransactionRepository transactions;

    public EscrowController(EscrowProgram program, PlatformSigners signers, CampaignCommandService commands, TransactionRepository transactions) {
        this.program = program;
        this.signers = signers;
        this.commands = commands;
        this.transactions = transactions;
    }

    public record AnchorRequest(String operationKey, String root, String previousRoot, Long recordCount) {
    }

    @GetMapping("/config")
    public Responses.Config config() {
        ProgramAccounts.Config c = program.config();
        return new Responses.Config(program.manifest().cluster().name(), program.manifest().programId(), program.manifest().programVersion(),
                program.manifest().mint(), program.addresses().vault().toBase58(), c.paused(), signers.available(), c.operator().toBase58(),
                c.approver().toBase58(), c.guardian().toBase58(), c.coSigner().toBase58(), GUARDIAN_HOLD_MAX_SECONDS);
    }

    @GetMapping("/campaigns/{campaignId}")
    public Responses.Campaign campaign(@PathVariable("campaignId") UUID campaignId) {
        ProgramAccounts.Campaign c = requireCampaign(campaignId);
        return new Responses.Campaign(campaignId, program.addresses().campaign(campaignId).toBase58(), c.status().name(), c.beneficiary().toBase58(),
                c.releaseDelay(), c.confirmed(), c.available(), c.reserved(), c.refundReserved(), c.disbursed(), c.refunded(),
                c.adjustmentCredits(), c.adjustmentDebits());
    }

    @GetMapping("/campaigns/{campaignId}/milestones/{milestoneId}")
    public Responses.Milestone milestone(@PathVariable("campaignId") UUID campaignId, @PathVariable("milestoneId") UUID milestoneId) {
        ProgramAccounts.Milestone m = requireCampaign(campaignId).milestones().stream().filter(milestone -> milestone.id().equals(milestoneId))
                .findFirst().orElseThrow(() -> new ApiException(404, "MILESTONE_NOT_FOUND", "the campaign has no such milestone"));
        return new Responses.Milestone(campaignId, milestoneId, m.planned(), m.reserved(), m.released(), m.openDisputes(), m.openDonorDisputes(),
                m.openHolds(), m.acceptedEvidence());
    }

    @GetMapping("/campaigns/{campaignId}/reservations/{requestId}")
    public Responses.Reservation reservation(@PathVariable("campaignId") UUID campaignId, @PathVariable("requestId") UUID requestId) {
        return program.accounts().reservation(campaignId, requestId)
                .map(r -> new Responses.Reservation(campaignId, requestId, r.status(), r.milestoneId(), r.amount(), time(r.releaseAt()),
                        r.coSignedAt() == 0 ? null : r.coSigner().toBase58(), time(r.coSignedAt())))
                .orElseGet(() -> new Responses.Reservation(campaignId, requestId, "NONE", null, null, null, null, null));
    }

    @GetMapping("/campaigns/{campaignId}/payouts/{requestId}")
    public Responses.Payout payout(@PathVariable("campaignId") UUID campaignId, @PathVariable("requestId") UUID requestId) {
        return program.accounts().reservation(campaignId, requestId).filter(r -> r.payoutRecordedAt() != 0)
                .map(r -> new Responses.Payout(campaignId, requestId, true, hex(r.bankReferenceHash()), r.payoutRecordedAt(), time(r.receiptConfirmedAt())))
                .orElseGet(() -> new Responses.Payout(campaignId, requestId, false, null, null, null));
    }

    @GetMapping("/campaigns/{campaignId}/donor-disputes/{donationId}/{milestoneId}")
    public Responses.DonorDispute donorDispute(@PathVariable("campaignId") UUID campaignId, @PathVariable("donationId") UUID donationId,
                                               @PathVariable("milestoneId") UUID milestoneId) {
        ProgramAccounts.DonorDisputeSnapshot snapshot = program.accounts().donorDispute(campaignId, donationId, milestoneId);
        return snapshot.dispute()
                .map(d -> new Responses.DonorDispute(campaignId, donationId, milestoneId, true, d.open(), d.openedAt(), d.expiresAt(), snapshot.observedAt()))
                .orElseGet(() -> new Responses.DonorDispute(campaignId, donationId, milestoneId, false, false, null, null, snapshot.observedAt()));
    }

    @GetMapping("/reserves")
    public Responses.Reserves reserves() {
        ProgramAccounts.Config config = program.config();
        ProgramAccounts.ReserveAttestation a = config.reserves();
        String programId = program.manifest().programId();
        if (a.period() == 0) {
            return new Responses.Reserves(programId, config.totalHeld(), false, null, null, null, null, null, null, null);
        }
        return new Responses.Reserves(programId, config.totalHeld(), true, a.period(), a.attestedAt(), a.attester().toBase58(), a.bankBalance(),
                a.heldAtAttestation(), a.heldAtAttestation() - a.bankBalance(), hex(a.statementHash()));
    }

    @GetMapping("/anchors/{kind}/latest")
    public Responses.Anchor latestAnchor(@PathVariable("kind") HistoryKind kind) {
        String address = program.addresses().historyAnchor(kind).toBase58();
        return program.accounts().historyAnchor(kind)
                .map(a -> new Responses.Anchor(kind.name(), address, a.count(), hex(a.root()), a.recordCount(), a.anchoredAt()))
                .orElseGet(() -> new Responses.Anchor(kind.name(), address, 0, null, null, null));
    }

    @PostMapping("/campaigns/{campaignId}/actions/{action}/execute")
    public Responses.Transaction execute(@PathVariable("campaignId") UUID campaignId, @PathVariable("action") String action,
                                         @RequestBody CommandRequest request) {
        return response(commands.execute(campaignId, action, request));
    }

    @PostMapping("/anchors/{kind}/execute")
    public Responses.Transaction anchor(@PathVariable("kind") HistoryKind kind, @RequestBody AnchorRequest request) {
        return response(commands.anchor(kind, request.operationKey(), request.root(), request.previousRoot(), request.recordCount()));
    }

    @GetMapping("/transactions/{operationKey}")
    public Responses.Transaction transaction(@PathVariable("operationKey") String operationKey) {
        return transactions.find(operationKey).map(EscrowController::response)
                .orElseThrow(() -> new ApiException(404, "TRANSACTION_NOT_FOUND", "no transaction has this operation key"));
    }

    private ProgramAccounts.Campaign requireCampaign(UUID campaignId) {
        return program.accounts().campaign(campaignId)
                .orElseThrow(() -> new ApiException(404, "CAMPAIGN_NOT_FOUND", "the chain has no escrow for this campaign"));
    }

    private static Responses.Transaction response(TransactionRecord r) {
        return new Responses.Transaction(r.operationKey(), r.state().name(), r.signature(), r.slot(), r.error(), r.signerRole().name());
    }

    private static Long time(long epochSeconds) {
        return epochSeconds == 0 ? null : epochSeconds;
    }

    private static String hex(byte[] value) {
        return "0x" + HexFormat.of().formatHex(value);
    }
}
