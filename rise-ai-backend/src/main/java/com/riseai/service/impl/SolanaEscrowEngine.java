package com.riseai.service.impl;

import com.riseai.configuration.SolanaEscrowProperties;
import com.riseai.entity.Donation;
import com.riseai.entity.EscrowAccount;
import com.riseai.entity.EscrowLedgerEntry;
import com.riseai.entity.Milestone;
import com.riseai.enums.ChainCommandStatus;
import com.riseai.enums.EscrowStatus;
import com.riseai.enums.LedgerDirection;
import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import com.riseai.repository.ChainCommandRepository;
import com.riseai.repository.DonationRepository;
import com.riseai.repository.EscrowAccountRepository;
import com.riseai.repository.MilestoneRepository;
import com.riseai.service.EscrowEngine;
import com.riseai.util.ChainValues;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Keeps the MySQL ledger and every business rule of the simulated engine, and queues the matching escrow program transaction in the
 * same database transaction. {@link #release} is the exception: it runs only after the chain has released the funds, so the
 * command that starts a release goes through ChainEscrowRecorder instead.
 */
@Service
@Primary
@ConditionalOnProperty(prefix = "rise.escrow", name = "engine", havingValue = "solana")
public class SolanaEscrowEngine implements EscrowEngine {
    private static final String ADDRESS = "[1-9A-HJ-NP-Za-km-z]{32,44}";

    private final SimulatedEscrowEngine ledger;
    private final ChainCommandWriter commands;
    private final MilestoneRepository milestones;
    private final EscrowAccountRepository accounts;
    private final SolanaEscrowProperties properties;
    private final DonationRepository donations;
    private final ChainCommandRepository chainCommands;

    public SolanaEscrowEngine(SimulatedEscrowEngine ledger, ChainCommandWriter commands, MilestoneRepository milestones,
                                 EscrowAccountRepository accounts, SolanaEscrowProperties properties, DonationRepository donations,
                                 ChainCommandRepository chainCommands) {
        if (properties.beneficiaryAddress() == null || !properties.beneficiaryAddress().matches(ADDRESS)) {
            throw new IllegalStateException("rise.solana.beneficiary-address must be a Solana address");
        }
        if (properties.internalApiKey() == null || properties.internalApiKey().isBlank()) {
            throw new IllegalStateException("rise.solana.internal-api-key is required with the solana engine");
        }
        this.ledger = ledger;
        this.commands = commands;
        this.milestones = milestones;
        this.accounts = accounts;
        this.properties = properties;
        this.donations = donations;
        this.chainCommands = chainCommands;
    }

    @Override
    public EscrowAccount openAccount(UUID campaignId, String currency) {
        boolean alreadyOpen = accounts.findByCampaignIdAndCurrency(campaignId, currency).isPresent();
        EscrowAccount account = ledger.openAccount(campaignId, currency);
        if (!alreadyOpen) {
            List<Milestone> planned = milestones.findByCampaignIdOrderBySequenceNumberAsc(campaignId);
            BigDecimal target = planned.stream().map(Milestone::getPlannedAmount).reduce(BigDecimal.ZERO, BigDecimal::add);
            commands.enqueue(campaignId, ChainActions.OPEN, Map.of(
                    "beneficiary", properties.beneficiaryAddress(),
                    "target", ChainValues.baseUnits(target),
                    "releaseDelay", properties.releaseDelay().toSeconds(),
                    "milestoneIds", planned.stream().map(Milestone::getId).toList(),
                    "plannedAmounts", planned.stream().map(m -> ChainValues.baseUnits(m.getPlannedAmount())).toList()), campaignId, null);
        }
        return account;
    }

    @Override
    public void changeStatus(UUID campaignId, String currency, EscrowStatus status, UUID actorId, String reason) {
        boolean changes = accounts.findByCampaignIdAndCurrency(campaignId, currency).filter(a -> a.getEscrowStatus() != status).isPresent();
        ledger.changeStatus(campaignId, currency, status, actorId, reason);
        if (changes) {
            commands.enqueue(campaignId, ChainActions.STATUS, Map.of("status", status.name()), campaignId, actorId);
        }
    }

    @Override
    public EscrowLedgerEntry recordContribution(UUID campaignId, String currency, UUID donationId, BigDecimal amount, UUID actorId) {
        EscrowLedgerEntry entry = ledger.recordContribution(campaignId, currency, donationId, amount, actorId);
        Map<String, Object> fields = new HashMap<>(Map.of("donationId", donationId, "amount", ChainValues.baseUnits(amount)));
        donations.findById(donationId).map(Donation::getDisputeRoot).ifPresent(root -> fields.put("disputeRoot", root));
        commands.enqueue(campaignId, ChainActions.CONTRIBUTION, fields, donationId, actorId);
        return entry;
    }

    /** One dispute per donation and milestone, as on-chain; a FAILED attempt may be retried. */
    @Override
    public void relayDonorDispute(UUID campaignId, UUID donationId, UUID milestoneId, String milestoneSecret, int leafIndex, List<String> proof, UUID actorId) {
        UUID reference = ChainValues.donorDisputeReference(donationId, milestoneId);
        if (chainCommands.existsByReferenceIdAndActionInAndStatusIn(reference, List.of(ChainActions.DONOR_DISPUTE),
                List.of(ChainCommandStatus.PENDING, ChainCommandStatus.SUBMITTED, ChainCommandStatus.CONFIRMED))) {
            throw new ApplicationException(ErrorCode.DUPLICATE_OPERATION, "This donation already disputed this milestone");
        }
        commands.enqueue(campaignId, ChainActions.DONOR_DISPUTE, Map.of("donationId", donationId, "milestoneId",
                milestoneId, "milestoneSecret", milestoneSecret, "leafIndex", leafIndex, "proof", proof), reference, actorId);
    }

    @Override
    public EscrowLedgerEntry reserve(UUID campaignId, String currency, UUID milestoneId, UUID disbursementId, BigDecimal amount, UUID actorId) {
        EscrowLedgerEntry entry = ledger.reserve(campaignId, currency, milestoneId, disbursementId, amount, actorId);
        commands.enqueue(campaignId, ChainActions.RESERVE, Map.of("milestoneId", milestoneId, "requestId", disbursementId,
                "amount", ChainValues.baseUnits(amount)), disbursementId, actorId);
        return entry;
    }

    @Override
    public EscrowLedgerEntry cancelReservation(UUID campaignId, String currency, UUID milestoneId, UUID disbursementId, BigDecimal amount, UUID actorId) {
        EscrowLedgerEntry entry = ledger.cancelReservation(campaignId, currency, milestoneId, disbursementId, amount, actorId);
        commands.enqueue(campaignId, ChainActions.CANCEL_RESERVATION, Map.of("requestId", disbursementId), disbursementId, actorId);
        return entry;
    }

    /** Called once the chain has executed the release, so only the MySQL mirror is written here. */
    @Override
    public EscrowLedgerEntry release(UUID campaignId, String currency, UUID milestoneId, UUID disbursementId, BigDecimal amount, UUID actorId) {
        return ledger.release(campaignId, currency, milestoneId, disbursementId, amount, actorId);
    }

    /** On-chain, recording consumes the refund reservation, so the release queued just before it in this transaction is dropped. */
    @Override
    public EscrowLedgerEntry recordRefund(UUID campaignId, String currency, UUID donationId, UUID refundRequestId, BigDecimal amount, UUID actorId) {
        EscrowLedgerEntry entry = ledger.recordRefund(campaignId, currency, donationId, refundRequestId, amount, actorId);
        commands.dropPending(refundRequestId, ChainActions.RELEASE_REFUND_RESERVATION);
        commands.enqueue(campaignId, ChainActions.RECORD_REFUND, Map.of("donationId", donationId, "refundId", refundRequestId), refundRequestId, actorId);
        return entry;
    }

    @Override
    public EscrowLedgerEntry reserveRefund(UUID campaignId, String currency, UUID donationId, UUID refundRequestId, BigDecimal amount, UUID actorId) {
        EscrowLedgerEntry entry = ledger.reserveRefund(campaignId, currency, donationId, refundRequestId, amount, actorId);
        commands.enqueue(campaignId, ChainActions.RESERVE_REFUND, Map.of("donationId", donationId, "refundId", refundRequestId,
                "amount", ChainValues.baseUnits(amount)), refundRequestId, actorId);
        return entry;
    }

    @Override
    public EscrowLedgerEntry releaseRefundReservation(UUID campaignId, String currency, UUID donationId, UUID refundRequestId, BigDecimal amount, UUID actorId) {
        EscrowLedgerEntry entry = ledger.releaseRefundReservation(campaignId, currency, donationId, refundRequestId, amount, actorId);
        commands.enqueue(campaignId, ChainActions.RELEASE_REFUND_RESERVATION, Map.of("donationId", donationId, "refundId", refundRequestId), refundRequestId, actorId);
        return entry;
    }

    @Override
    public EscrowLedgerEntry recordSettlementRefund(UUID campaignId, String currency, UUID settlementId, UUID donationId, BigDecimal amount, UUID actorId) {
        EscrowLedgerEntry entry = ledger.recordSettlementRefund(campaignId, currency, settlementId, donationId, amount, actorId);
        commands.enqueue(campaignId, ChainActions.SETTLEMENT_REFUND, Map.of("settlementId", settlementId, "donationId", donationId,
                "amount", ChainValues.baseUnits(amount)), settlementId, actorId);
        return entry;
    }

    @Override
    public EscrowLedgerEntry recordAdjustment(UUID campaignId, String currency, UUID adjustmentId, LedgerDirection direction, BigDecimal amount, UUID actorId) {
        EscrowLedgerEntry entry = ledger.recordAdjustment(campaignId, currency, adjustmentId, direction, amount, actorId);
        commands.enqueue(campaignId, ChainActions.ADJUSTMENT, Map.of("adjustmentId", adjustmentId, "credit", direction == LedgerDirection.CREDIT,
                "amount", ChainValues.baseUnits(amount)), adjustmentId, actorId);
        return entry;
    }
}
