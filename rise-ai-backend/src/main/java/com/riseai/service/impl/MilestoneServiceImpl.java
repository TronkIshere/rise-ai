package com.riseai.service.impl;

import com.riseai.dto.request.MilestoneRequest;
import com.riseai.dto.request.MilestoneImageChange;
import com.riseai.repository.MilestoneImageStore;
import org.springframework.transaction.annotation.Isolation;
import java.util.Objects;
import com.riseai.dto.response.MilestoneResponse;
import com.riseai.dto.response.StatusHistoryResponse;
import com.riseai.entity.Campaign;
import com.riseai.entity.Milestone;
import com.riseai.enums.CampaignStatus;
import com.riseai.enums.DisbursementStatus;
import com.riseai.enums.EvidenceStatus;
import com.riseai.enums.MilestoneStatus;
import com.riseai.enums.Role;
import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import com.riseai.mapper.RiseEvents;
import com.riseai.repository.DisbursementRepository;
import com.riseai.repository.EvidenceRepository;
import com.riseai.repository.MilestoneRepository;
import com.riseai.security.AuthUser;
import com.riseai.service.AuditService;
import com.riseai.service.CampaignService;
import com.riseai.service.DomainEventPublisher;
import com.riseai.service.MilestoneService;
import com.riseai.util.Money;
import com.riseai.util.States;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class MilestoneServiceImpl implements MilestoneService {
    private static final Set<MilestoneStatus> DERIVED = EnumSet.of(MilestoneStatus.IN_PROGRESS, MilestoneStatus.EVIDENCE_SUBMITTED,
            MilestoneStatus.UNDER_REVIEW, MilestoneStatus.PARTIALLY_DISBURSED, MilestoneStatus.DISBURSED);
    private static final Set<MilestoneStatus> DISPUTABLE = EnumSet.of(MilestoneStatus.READY, MilestoneStatus.IN_PROGRESS,
            MilestoneStatus.EVIDENCE_SUBMITTED, MilestoneStatus.UNDER_REVIEW, MilestoneStatus.PARTIALLY_DISBURSED, MilestoneStatus.DISBURSED);
    private final MilestoneImageStore images;
    private final com.fasterxml.jackson.databind.ObjectMapper mapper;
    private static final String ENTITY = "MILESTONE";

    private final MilestoneRepository milestoneRepository;
    private final CampaignService campaignService;
    private final EvidenceRepository evidenceRepository;
    private final DisbursementRepository disbursementRepository;
    private final AuditService auditService;
    private final DomainEventPublisher domainEvents;

    @Transactional(isolation = Isolation.READ_COMMITTED)
    @Override
    public MilestoneResponse create(AuthUser actor, UUID campaignId, MilestoneRequest request) {
        return create(actor, campaignId, request, null);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    @Override
    public MilestoneResponse create(AuthUser actor, UUID campaignId, MilestoneRequest request, String key) {
        Campaign campaign = editable(actor, campaignId);
        byte[] hash = key == null ? null : fingerprint(request);
        UUID existing = images.replay(campaignId, actor.id(), "CREATE", key, hash);
        if (existing != null) return get(actor, existing);
        if (request.imageChange() != null && request.imageChange().action() != MilestoneImageChange.Action.SET)
            throw new ApplicationException(ErrorCode.INVALID_REQUEST);
        BigDecimal amount = validate(request);
        BigDecimal planned = Money.orZero(milestoneRepository.sumPlannedAmount(campaignId));
        if (planned.add(amount).compareTo(campaign.getTargetAmount()) > 0) {
            throw new ApplicationException(ErrorCode.BUDGET_MISMATCH, "Total milestone budgets would exceed the campaign targetAmount");
        }
        Milestone milestone = new Milestone();
        milestone.setCampaignId(campaignId);
        Integer max = milestoneRepository.maxSequence(campaignId);
        milestone.setSequenceNumber(max == null ? 1 : max + 1);
        apply(milestone, request, amount);
        milestone.setMilestoneStatus(MilestoneStatus.PLANNED);
        milestoneRepository.saveAndFlush(milestone);
        changeImage(actor, milestone, request.imageChange());
        images.remember(campaignId, actor.id(), "CREATE", key, hash, milestone.getId());
        auditService.transition(actor.id(), "MILESTONE_CREATED", ENTITY, milestone.getId(), null, MilestoneStatus.PLANNED, null);
        domainEvents.publish(RiseEvents.milestoneCreated(milestone, campaign.getCurrency(), actor));
        return MilestoneResponse.from(milestone, 0L);
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    @Override
    public MilestoneResponse update(AuthUser actor, UUID id, MilestoneRequest request) {
        Campaign campaign = editable(actor, milestoneRepository.campaignIdOf(id)
                .orElseThrow(() -> ApplicationException.notFound("Milestone")));
        Milestone milestone = lock(id);
        BigDecimal amount = validate(request);
        BigDecimal others = Money.orZero(milestoneRepository.sumPlannedAmountExcluding(campaign.getId(), id));
        if (others.add(amount).compareTo(campaign.getTargetAmount()) > 0) {
            throw new ApplicationException(ErrorCode.BUDGET_MISMATCH, "Total milestone budgets would exceed the campaign targetAmount");
        }
        apply(milestone, request, amount);
        changeImage(actor, milestone, request.imageChange());
        auditService.record(actor.id(), "MILESTONE_UPDATED", ENTITY, id, null, null, null);
        return MilestoneResponse.from(milestone, evidenceRepository.countByMilestoneId(id));
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    @Override
    public void delete(AuthUser actor, UUID id) {
        Campaign campaign = editable(actor, milestoneRepository.campaignIdOf(id)
                .orElseThrow(() -> ApplicationException.notFound("Milestone")));
        Milestone milestone = lock(id);
        if (milestone.getImageId() != null)
            changeImage(actor, milestone, new MilestoneImageChange(MilestoneImageChange.Action.REMOVE, null, milestone.getImageId()));
        milestoneRepository.delete(milestone);
        milestoneRepository.flush();
        int sequence = 1;
        for (Milestone remaining : milestoneRepository.findByCampaignIdOrderBySequenceNumberAsc(campaign.getId())) {
            remaining.setSequenceNumber(sequence++);
            milestoneRepository.flush();
        }
        auditService.record(actor.id(), "MILESTONE_DELETED", ENTITY, id, milestone.getMilestoneStatus().name(), null, null);
    }

    @Transactional(readOnly = true)
    @Override
    public MilestoneResponse get(AuthUser actor, UUID id) {
        Milestone milestone = load(id);
        campaignService.loadVisible(milestone.getCampaignId(), actor);
        return MilestoneResponse.from(milestone, evidenceRepository.countByMilestoneId(id));
    }

    @Transactional(readOnly = true)
    @Override
    public List<MilestoneResponse> list(AuthUser actor, UUID campaignId) {
        campaignService.loadVisible(campaignId, actor);
        return milestoneRepository.findByCampaignIdOrderBySequenceNumberAsc(campaignId).stream()
                .map(m -> MilestoneResponse.from(m, null))
                .toList();
    }

    @Transactional(readOnly = true)
    @Override
    public List<StatusHistoryResponse> history(AuthUser actor, UUID id) {
        Milestone milestone = load(id);
        campaignService.loadVisible(milestone.getCampaignId(), actor);
        return auditService.history(ENTITY, id);
    }

    @Transactional
    @Override
    public MilestoneResponse start(AuthUser actor, UUID id) {
        Milestone milestone = lock(id);
        Campaign campaign = campaignService.loadOwned(actor, milestone.getCampaignId());
        States.require(campaign.getCampaignStatus(), CampaignStatus.ACTIVE);
        States.require(milestone.getMilestoneStatus(), MilestoneStatus.READY);
        move(milestone, MilestoneStatus.IN_PROGRESS, actor.id(), "MILESTONE_STARTED", null);
        return MilestoneResponse.from(milestone, evidenceRepository.countByMilestoneId(id));
    }

    @Transactional
    @Override
    public MilestoneResponse complete(AuthUser actor, UUID id, String reason) {
        AuthUser.require(actor).requireRole(Role.ADMIN);
        Milestone milestone = lock(id);
        Campaign campaign = campaignService.load(milestone.getCampaignId());
        if (actor.is(campaign.getCreatorId())) {
            throw new ApplicationException(ErrorCode.SELF_APPROVAL_NOT_ALLOWED);
        }
        States.require(milestone.getMilestoneStatus(), MilestoneStatus.DISBURSED, MilestoneStatus.PARTIALLY_DISBURSED);
        requireNoOpenRequests(milestone);
        milestone.setCompletedAt(Instant.now());
        move(milestone, MilestoneStatus.COMPLETED, actor.id(), "MILESTONE_COMPLETED", reason);
        promoteNext(campaign, actor.id());
        return MilestoneResponse.from(milestone, evidenceRepository.countByMilestoneId(id));
    }

    @Transactional
    @Override
    public MilestoneResponse cancel(AuthUser actor, UUID id, String reason) {
        AuthUser.require(actor).requireRole(Role.ADMIN);
        Milestone milestone = lock(id);
        Campaign campaign = campaignService.load(milestone.getCampaignId());
        States.require(milestone.getMilestoneStatus(), MilestoneStatus.PLANNED, MilestoneStatus.READY, MilestoneStatus.IN_PROGRESS, MilestoneStatus.EVIDENCE_SUBMITTED);
        requireNoOpenRequests(milestone);
        move(milestone, MilestoneStatus.CANCELLED, actor.id(), "MILESTONE_CANCELLED", reason);
        promoteNext(campaign, actor.id());
        return MilestoneResponse.from(milestone, evidenceRepository.countByMilestoneId(id));
    }

    @Transactional(propagation = Propagation.MANDATORY)
    @Override
    public void refreshStatus(Milestone milestone, UUID actorId, String reason) {
        if (!DERIVED.contains(milestone.getMilestoneStatus())) {
            return;
        }
        MilestoneStatus target = derive(milestone);
        if (target != milestone.getMilestoneStatus()) {
            move(milestone, target, actorId, "MILESTONE_STATUS_CHANGED", reason);
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    @Override
    public void markDisputed(UUID milestoneId, UUID actorId, String reason) {
        Milestone milestone = lock(milestoneId);
        if (DISPUTABLE.contains(milestone.getMilestoneStatus())) {
            milestone.setPreDisputeStatus(milestone.getMilestoneStatus());
            move(milestone, MilestoneStatus.DISPUTED, actorId, "MILESTONE_DISPUTED", reason);
        }
    }

    @Transactional(propagation = Propagation.MANDATORY)
    @Override
    public void restoreAfterDispute(UUID milestoneId, UUID actorId, String reason) {
        Milestone milestone = lock(milestoneId);
        if (milestone.getMilestoneStatus() != MilestoneStatus.DISPUTED) {
            return;
        }
        MilestoneStatus previous = milestone.getPreDisputeStatus() == null ? MilestoneStatus.IN_PROGRESS : milestone.getPreDisputeStatus();
        MilestoneStatus restored = DERIVED.contains(previous) ? derive(milestone) : previous;
        milestone.setPreDisputeStatus(null);
        move(milestone, restored, actorId, "MILESTONE_DISPUTE_RELEASED", reason);
    }

    private MilestoneStatus derive(Milestone milestone) {
        if (disbursementRepository.existsByMilestoneIdAndRequestStatusIn(milestone.getId(), DisbursementStatus.OPEN)) {
            return MilestoneStatus.UNDER_REVIEW;
        }
        if (milestone.getReleasedAmount().compareTo(milestone.getPlannedAmount()) >= 0) {
            return MilestoneStatus.DISBURSED;
        }
        if (milestone.getReleasedAmount().signum() > 0) {
            return MilestoneStatus.PARTIALLY_DISBURSED;
        }
        if (evidenceRepository.existsByMilestoneIdAndEvidenceStatusIn(milestone.getId(), EvidenceStatus.VALID)) {
            return MilestoneStatus.EVIDENCE_SUBMITTED;
        }
        return MilestoneStatus.IN_PROGRESS;
    }

    private void promoteNext(Campaign campaign, UUID actorId) {
        if (campaign.getCampaignStatus() != CampaignStatus.ACTIVE || milestoneRepository.existsByCampaignIdAndMilestoneStatusIn(campaign.getId(), ACTIVE_WORK)) {
            return;
        }
        milestoneRepository.findFirstByCampaignIdAndMilestoneStatusOrderBySequenceNumberAsc(campaign.getId(), MilestoneStatus.PLANNED)
                .ifPresent(next -> move(next, MilestoneStatus.READY, actorId, "MILESTONE_READY", "Previous milestone closed"));
    }

    private void requireNoOpenRequests(Milestone milestone) {
        if (milestone.getReservedAmount().signum() > 0
                || disbursementRepository.existsByMilestoneIdAndRequestStatusIn(milestone.getId(), DisbursementStatus.OPEN)) {
            throw new ApplicationException(ErrorCode.OPEN_REQUEST_EXISTS, "Milestone has open disbursement requests or reserved funds");
        }
    }

    private Campaign editable(AuthUser actor, UUID campaignId) {
        campaignService.lock(campaignId);
        Campaign campaign = campaignService.loadOwned(actor, campaignId);
        MilestoneImagesImpl.editable(campaign);
        return campaign;
    }

    private byte[] fingerprint(MilestoneRequest request) {
        try {
            return MilestoneImagesImpl.digest(mapper.writeValueAsBytes(request));
        } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
            throw new ApplicationException(ErrorCode.INVALID_REQUEST);
        }
    }

    private void changeImage(AuthUser actor, Milestone milestone, MilestoneImageChange change) {
        if (change == null) return;
        UUID old = milestone.getImageId();
        if (!Objects.equals(old, change.expectedImageId()))
            throw new ApplicationException(ErrorCode.CONCURRENT_MODIFICATION);
        if (change.action() == MilestoneImageChange.Action.SET && change.uploadId() != null) {
            var next = images.find(milestone.getCampaignId(), actor.id(), change.uploadId());
            if (!"TEMP".equals(next.state())) throw new ApplicationException(ErrorCode.DUPLICATE_OPERATION);
            if (!next.expiresAt().isAfter(java.time.Instant.now())) throw new ApplicationException(ErrorCode.IMAGE_EXPIRED);
            images.attach(next.id());
            milestone.setImageId(next.id());
            milestone.setImageWidth(next.width());
            milestone.setImageHeight(next.height());
        } else if (change.action() == MilestoneImageChange.Action.REMOVE && change.uploadId() == null && old != null) {
            milestone.setImageId(null);
            milestone.setImageWidth(null);
            milestone.setImageHeight(null);
        } else {
            throw new ApplicationException(ErrorCode.INVALID_REQUEST);
        }
        if (old != null) images.retire(old);
        auditService.record(actor.id(), "MILESTONE_IMAGE_" + change.action(), ENTITY, milestone.getId(),
                null, null, AuditService.meta("oldImageId", old, "newImageId", milestone.getImageId()));
    }

    private BigDecimal validate(MilestoneRequest request) {
        if (!request.dueAt().isAfter(request.startAt())) {
            throw new ApplicationException(ErrorCode.INVALID_REQUEST, "dueAt must be after startAt");
        }
        return Money.requirePositive(request.plannedAmount());
    }

    private void apply(Milestone milestone, MilestoneRequest request, BigDecimal amount) {
        milestone.setTitle(request.title().trim());
        milestone.setDescription(request.description());
        milestone.setPlannedAmount(amount);
        milestone.setStartAt(request.startAt());
        milestone.setDueAt(request.dueAt());
        milestone.setReleaseConditions(request.releaseConditions());
        milestone.setExpectedDeliverables(request.expectedDeliverables());
    }

    private void move(Milestone milestone, MilestoneStatus target, UUID actorId, String action, String reason) {
        MilestoneStatus previous = milestone.getMilestoneStatus();
        milestone.setMilestoneStatus(target);
        auditService.transition(actorId, action, ENTITY, milestone.getId(), previous, target, reason);
    }

    private Milestone load(UUID id) {
        return milestoneRepository.findById(id).orElseThrow(() -> ApplicationException.notFound("Milestone"));
    }

    private Milestone lock(UUID id) {
        return milestoneRepository.findByIdForUpdate(id).orElseThrow(() -> ApplicationException.notFound("Milestone"));
    }
}
