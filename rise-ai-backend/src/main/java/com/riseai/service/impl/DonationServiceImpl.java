package com.riseai.service.impl;

import com.riseai.client.AvalancheGatewayClient;
import com.riseai.configuration.RiseProperties;
import com.riseai.dto.request.CreateDonationRequest;
import com.riseai.dto.request.OpenChainDisputeRequest;
import com.riseai.dto.response.DonationResponse;
import com.riseai.dto.response.DonorChainDisputeResponse;
import com.riseai.dto.response.DonorChainDisputeResponse.Status;
import com.riseai.entity.Campaign;
import com.riseai.entity.Donation;
import com.riseai.entity.EscrowLedgerEntry;
import com.riseai.entity.Milestone;
import com.riseai.enums.CampaignStatus;
import com.riseai.enums.DonationStatus;
import com.riseai.enums.PaymentMethod;
import com.riseai.enums.Role;
import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import com.riseai.mapper.RiseEvents;
import com.riseai.repository.ChainCommandRepository;
import com.riseai.repository.DonationRepository;
import com.riseai.repository.MilestoneRepository;
import com.riseai.repository.UserRepository;
import com.riseai.security.AuthUser;
import com.riseai.service.AuditService;
import com.riseai.service.CampaignService;
import com.riseai.service.DomainEventPublisher;
import com.riseai.service.DonationService;
import com.riseai.service.EscrowEngine;
import com.riseai.util.ChainValues;
import com.riseai.util.Codes;
import com.riseai.util.DisputeProofs;
import com.riseai.util.Money;
import com.riseai.util.States;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.function.BiFunction;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class DonationServiceImpl implements DonationService {
    private static final String ENTITY = "DONATION";

    private final DonationRepository donationRepository;
    private final MilestoneRepository milestoneRepository;
    private final UserRepository userRepository;
    private final CampaignService campaignService;
    private final EscrowEngine escrowEngine;
    private final AuditService auditService;
    private final DomainEventPublisher domainEvents;
    private final RiseProperties properties;
    private final ObjectProvider<AvalancheGatewayClient> gateway;
    private final ChainCommandRepository chainCommands;

    @Transactional
    @Override
    public DonationResponse create(AuthUser actor, UUID campaignId, CreateDonationRequest request, String idempotencyKey) {
        AuthUser.require(actor).requireRole(Role.DONOR);
        BigDecimal amount = Money.requirePositive(request.amount());
        if (idempotencyKey != null) {
            if (idempotencyKey.isBlank() || idempotencyKey.length() > 100) {
                throw new ApplicationException(ErrorCode.INVALID_REQUEST, "Idempotency-Key must be 1-100 characters");
            }
            Optional<Donation> existing = donationRepository.findByDonorIdAndIdempotencyKey(actor.id(), idempotencyKey);
            if (existing.isPresent()) {
                Donation donation = existing.get();
                if (!donation.getCampaignId().equals(campaignId) || donation.getAmount().compareTo(amount) != 0) {
                    throw new ApplicationException(ErrorCode.DUPLICATE_OPERATION, "Idempotency-Key was already used for a different donation");
                }
                return DonationResponse.full(donation, donorName(actor.id()));
            }
        }
        Campaign campaign = campaignService.loadVisible(campaignId, actor);
        if (actor.is(campaign.getCreatorId())) {
            throw new ApplicationException(ErrorCode.CONFLICT_OF_INTEREST, "Campaign creators cannot donate to their own campaign");
        }
        Instant now = Instant.now();
        if (campaign.getCampaignStatus() != CampaignStatus.ACTIVE || now.isBefore(campaign.getStartAt()) || now.isAfter(campaign.getEndAt())) {
            throw new ApplicationException(ErrorCode.CAMPAIGN_NOT_ACCEPTING_DONATIONS);
        }
        String currency = Money.requireCurrency(request.currency(), campaign.getCurrency());
        if (amount.compareTo(campaign.getMinimumDonationAmount()) < 0) {
            throw new ApplicationException(ErrorCode.DONATION_BELOW_MINIMUM,
                    "Minimum donation is " + campaign.getMinimumDonationAmount().toPlainString() + " " + campaign.getCurrency());
        }
        Donation donation = new Donation();
        donation.setDonationCode(Codes.generate("DON"));
        donation.setCampaignId(campaignId);
        donation.setDonorId(actor.id());
        donation.setAmount(amount);
        donation.setCurrency(currency);
        donation.setDonationStatus(DonationStatus.PENDING);
        donation.setPaymentMethod(request.paymentMethod() == null ? PaymentMethod.SIMULATED_BANK_TRANSFER : request.paymentMethod());
        donation.setAnonymous(Boolean.TRUE.equals(request.anonymous()));
        donation.setDonorMessage(request.donorMessage());
        donation.setIdempotencyKey(idempotencyKey);
        donation.setDisputeRoot(request.disputeRoot() == null ? null : request.disputeRoot().toLowerCase(java.util.Locale.ROOT));
        donationRepository.saveAndFlush(donation);
        auditService.transition(actor.id(), "DONATION_CREATED", ENTITY, donation.getId(), null, DonationStatus.PENDING,
                "Amount " + amount.toPlainString() + " " + currency);
        return DonationResponse.full(donation, donorName(actor.id()));
    }

    @Transactional
    @Override
    public DonationResponse confirm(AuthUser actor, UUID id, String simulatedReference) {
        AuthUser.require(actor).requireRole(Role.ADMIN);
        if (!properties.simulation().donationConfirmationEnabled()) {
            throw new ApplicationException(ErrorCode.SIMULATION_DISABLED);
        }
        Donation donation = lock(id);
        if (DonationStatus.COUNTED.contains(donation.getDonationStatus())) {
            throw new ApplicationException(ErrorCode.DUPLICATE_OPERATION, "Donation has already been confirmed");
        }
        States.require(donation.getDonationStatus(), DonationStatus.PENDING);
        if (actor.is(donation.getDonorId())) {
            throw new ApplicationException(ErrorCode.SELF_APPROVAL_NOT_ALLOWED, "You cannot confirm your own donation");
        }
        Campaign campaign = campaignService.load(donation.getCampaignId());
        if (campaign.getCampaignStatus() != CampaignStatus.ACTIVE) {
            throw new ApplicationException(ErrorCode.CAMPAIGN_NOT_ACCEPTING_DONATIONS, "Campaign is not ACTIVE; fail the donation instead");
        }
        if (campaign.getFundraisingClosedAt() != null || Instant.now().isAfter(campaign.getEndAt())) {
            throw new ApplicationException(ErrorCode.CAMPAIGN_NOT_ACCEPTING_DONATIONS, "Fundraising closed at the campaign end date; fail the donation instead");
        }
        donation.setConfirmedAt(Instant.now());
        donation.setSimulatedReference(simulatedReference == null || simulatedReference.isBlank() ? Codes.generate("SIM") : simulatedReference.trim());
        move(donation, DonationStatus.CONFIRMED, actor.id(), "DONATION_CONFIRMED", "Simulated payment confirmation");
        EscrowLedgerEntry entry = escrowEngine.recordContribution(campaign.getId(), donation.getCurrency(), donation.getId(), donation.getAmount(), actor.id());
        domainEvents.publish(RiseEvents.donationConfirmed(donation, entry, actor));
        return DonationResponse.full(donation, donorName(donation.getDonorId()));
    }

    @Transactional
    @Override
    public DonationResponse fail(AuthUser actor, UUID id, String reason) {
        AuthUser.require(actor).requireRole(Role.ADMIN);
        Donation donation = lock(id);
        States.require(donation.getDonationStatus(), DonationStatus.PENDING);
        move(donation, DonationStatus.FAILED, actor.id(), "DONATION_FAILED", reason);
        return DonationResponse.full(donation, donorName(donation.getDonorId()));
    }

    @Transactional
    @Override
    public DonationResponse cancel(AuthUser actor, UUID id) {
        Donation donation = lock(id);
        if (!AuthUser.require(actor).is(donation.getDonorId())) {
            throw ApplicationException.notFound("Donation");
        }
        States.require(donation.getDonationStatus(), DonationStatus.PENDING);
        move(donation, DonationStatus.CANCELLED, actor.id(), "DONATION_CANCELLED", "Cancelled by donor");
        return DonationResponse.full(donation, donorName(donation.getDonorId()));
    }

    @Transactional(readOnly = true)
    @Override
    public DonorChainDisputeResponse chainDispute(AuthUser actor, UUID id, UUID milestoneId) {
        Donation donation = ownedDonation(actor, id);
        disputeMilestone(donation, milestoneId);
        UUID reference = ChainValues.donorDisputeReference(id, milestoneId);
        var relay = chainCommands.findLatestByReferenceAndAction(reference.toString(), ChainActions.DONOR_DISPUTE).orElse(null);
        var relayStatus = relay == null ? null : relay.getStatus();
        var relayTxHash = relay == null ? null : relay.getTxHash();
        AvalancheGatewayClient client = gateway.getIfAvailable();
        if (client != null) {
            try {
                var dispute = client.donorDispute(ChainValues.bytes32(donation.getCampaignId()), ChainValues.bytes32(id), ChainValues.bytes32(milestoneId));
                Status status = !dispute.exists() ? Status.UNCONFIRMED : !dispute.open() ? Status.CLOSED
                        : dispute.observedAt() >= dispute.expiresAt() ? Status.EXPIRED_OPEN : Status.OPEN;
                return new DonorChainDisputeResponse(id, milestoneId, status,
                        dispute.exists() ? Instant.ofEpochSecond(dispute.openedAt()) : null,
                        dispute.exists() ? Instant.ofEpochSecond(dispute.expiresAt()) : null,
                        Instant.ofEpochSecond(dispute.observedAt()), relayStatus, relayTxHash);
            } catch (IllegalStateException | java.time.DateTimeException unavailable) {
                // A transport failure or unusable snapshot says nothing about whether the dispute exists.
            }
        }
        return new DonorChainDisputeResponse(id, milestoneId, Status.UNVERIFIABLE, null, null, null, relayStatus, relayTxHash);
    }

    @Transactional
    @Override
    public void openChainDispute(AuthUser actor, UUID id, OpenChainDisputeRequest request) {
        Donation donation = ownedDonation(actor, id);
        if (!DonationStatus.COUNTED.contains(donation.getDonationStatus()) || donation.refundableAmount().signum() <= 0) {
            throw new ApplicationException(ErrorCode.INVALID_STATE_TRANSITION, "Only a confirmed donation that was not fully refunded can dispute");
        }
        if (donation.getDisputeRoot() == null) {
            throw new ApplicationException(ErrorCode.INVALID_REQUEST, "This donation was made without a dispute code");
        }
        Milestone milestone = disputeMilestone(donation, request.milestoneId());
        if (!DisputeProofs.valid(donation.getDisputeRoot(), milestone.getId(), request.milestoneSecret(), request.leaves())) {
            throw new ApplicationException(ErrorCode.INVALID_REQUEST, "The dispute code does not match this donation");
        }
        escrowEngine.relayDonorDispute(donation.getCampaignId(), donation.getId(), milestone.getId(), request.milestoneSecret().toLowerCase(java.util.Locale.ROOT),
                request.leaves().stream().map(l -> l.toLowerCase(java.util.Locale.ROOT)).toList(), actor.id());
        auditService.record(actor.id(), "DONOR_CHAIN_DISPUTE_REQUESTED", ENTITY, donation.getId(), null, null, Map.of("milestoneId", milestone.getId().toString()));
    }

    private Donation ownedDonation(AuthUser actor, UUID id) {
        AuthUser donor = AuthUser.require(actor);
        return donationRepository.findById(id).filter(donation -> donor.is(donation.getDonorId()))
                .orElseThrow(() -> ApplicationException.notFound("Donation"));
    }

    private Milestone disputeMilestone(Donation donation, UUID milestoneId) {
        return milestoneRepository.findById(milestoneId).filter(milestone -> milestone.getCampaignId().equals(donation.getCampaignId()))
                .orElseThrow(() -> ApplicationException.notFound("Milestone"));
    }

    @Transactional(propagation = Propagation.MANDATORY)
    @Override
    public int failPendingAfterFundraisingClose(UUID campaignId) {
        List<Donation> pending = donationRepository.lockByCampaignIdAndDonationStatusIn(campaignId, EnumSet.of(DonationStatus.PENDING));
        for (Donation donation : pending) {
            move(donation, DonationStatus.FAILED, null, "DONATION_FAILED", "Fundraising closed before the simulated payment was confirmed");
        }
        return pending.size();
    }

    @Transactional(readOnly = true)
    @Override
    public DonationResponse get(AuthUser actor, UUID id) {
        Donation donation = donationRepository.findById(id).orElseThrow(() -> ApplicationException.notFound("Donation"));
        String donor = donorName(donation.getDonorId());
        if (AuthUser.require(actor).isAdmin() || actor.is(donation.getDonorId())) {
            return DonationResponse.full(donation, donor);
        }
        Campaign campaign = campaignService.load(donation.getCampaignId());
        if (actor.is(campaign.getCreatorId())) {
            return DonationResponse.masked(donation, donor);
        }
        throw ApplicationException.notFound("Donation");
    }

    @Transactional(readOnly = true)
    @Override
    public Page<DonationResponse> mine(AuthUser actor, Pageable pageable) {
        return map(donationRepository.findByDonorId(AuthUser.require(actor).id(), pageable), DonationResponse::full);
    }

    @Transactional(readOnly = true)
    @Override
    public Page<DonationResponse> publicList(AuthUser actor, UUID campaignId, Pageable pageable) {
        campaignService.loadVisible(campaignId, actor);
        return map(donationRepository.findByCampaignIdAndDonationStatusIn(campaignId, DonationStatus.COUNTED, pageable), DonationResponse::masked);
    }

    @Transactional(readOnly = true)
    @Override
    public Page<DonationResponse> manageList(AuthUser actor, UUID campaignId, DonationStatus status, Pageable pageable) {
        campaignService.loadOwnerOrAdmin(actor, campaignId);
        Page<Donation> page = status == null
                ? donationRepository.findByCampaignId(campaignId, pageable)
                : donationRepository.findByCampaignIdAndDonationStatusIn(campaignId, EnumSet.of(status), pageable);
        return map(page, actor.isAdmin() ? DonationResponse::full : DonationResponse::masked);
    }

    @Transactional(readOnly = true)
    @Override
    public Page<DonationResponse> adminList(DonationStatus status, Pageable pageable) {
        Page<Donation> page = status == null ? donationRepository.findAll(pageable) : donationRepository.findByDonationStatus(status, pageable);
        return map(page, DonationResponse::full);
    }

    private Page<DonationResponse> map(Page<Donation> page, BiFunction<Donation, String, DonationResponse> mapper) {
        if (page.isEmpty()) {
            return page.map(d -> mapper.apply(d, null));
        }
        Map<UUID, String> donors = userRepository.findDisplayNames(page.map(Donation::getDonorId).toSet()).stream()
                .collect(Collectors.toMap(UserRepository.DisplayName::getId, UserRepository.DisplayName::getFullName));
        return page.map(d -> mapper.apply(d, donors.get(d.getDonorId())));
    }

    private String donorName(UUID donorId) {
        return userRepository.findDisplayNames(List.of(donorId)).stream().findFirst().map(UserRepository.DisplayName::getFullName).orElse(null);
    }

    private void move(Donation donation, DonationStatus target, UUID actorId, String action, String reason) {
        DonationStatus previous = donation.getDonationStatus();
        donation.setDonationStatus(target);
        auditService.transition(actorId, action, ENTITY, donation.getId(), previous, target, reason);
    }

    private Donation lock(UUID id) {
        return donationRepository.findByIdForUpdate(id).orElseThrow(() -> ApplicationException.notFound("Donation"));
    }
}
