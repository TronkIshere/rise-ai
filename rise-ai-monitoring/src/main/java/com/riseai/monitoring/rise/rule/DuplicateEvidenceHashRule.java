package com.riseai.monitoring.rise.rule;

import com.riseai.monitoring.core.event.Severity;
import com.riseai.monitoring.core.finding.Finding;
import com.riseai.monitoring.core.finding.FindingCategory;
import com.riseai.monitoring.core.finding.RecommendedAction;
import com.riseai.monitoring.repository.RiseProjectionRepository;
import com.riseai.monitoring.repository.RiseProjectionRepository.EvidenceHashRow;
import com.riseai.monitoring.rise.RiseEnvelope;
import com.riseai.monitoring.rise.RiseEventTypes;
import com.riseai.monitoring.rise.RiseFindingRule;
import lombok.AccessLevel;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Objects;

@Component
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class DuplicateEvidenceHashRule implements RiseFindingRule {
    public static final String ID = "rise.evidence.duplicate-file-hash";
    private static final int MAX_LISTED_IDS = 20;

    RiseProjectionRepository projection;

    @Override
    public String getId() {
        return ID;
    }

    @Override
    public String getVersion() {
        return "1";
    }

    @Override
    public String getDescription() {
        return "EV-01: the same evidence file hash was already submitted for a different milestone";
    }

    @Override
    public List<Finding> evaluate(RiseEnvelope envelope) {
        if (!envelope.is(RiseEventTypes.MILESTONE_EVIDENCE_SUBMITTED)) {
            return List.of();
        }
        String hash = envelope.fileHash();
        String evidenceId = envelope.text("evidenceId");
        String milestoneId = envelope.text("milestoneId");
        if (hash == null || !RuleSupport.validId(evidenceId) || !RuleSupport.validId(milestoneId)) {
            return List.of();
        }
        String campaignId = envelope.reference("campaignId");
        List<EvidenceHashRow> earlier = projection.evidenceWithHash(hash, envelope.eventId()).stream()
                .filter(row -> !row.milestoneId().equals(milestoneId) && !row.evidenceId().equals(evidenceId))
                .toList();
        if (earlier.isEmpty()) {
            return List.of();
        }
        long otherCampaigns = earlier.stream().map(EvidenceHashRow::campaignId).filter(Objects::nonNull)
                .filter(id -> !id.equals(campaignId)).distinct().count();
        Severity severity = otherCampaigns > 0 ? Severity.HIGH : Severity.MEDIUM;
        String explanation = "Cùng một tệp (SHA-256 " + hash.substring(0, Math.min(12, hash.length())) + "...) đã được nộp làm minh chứng cho "
                + earlier.stream().map(EvidenceHashRow::milestoneId).distinct().count() + " cột mốc khác"
                + (otherCampaigns > 0 ? ", trong đó có " + otherCampaigns + " chiến dịch khác" : " của cùng chiến dịch")
                + ". Dùng lại một chứng từ có thể hợp lệ, ví dụ một hóa đơn chung cho nhiều cột mốc, nên người kiểm tra cần xác nhận chứng từ áp dụng ở đây thế nào. Cảnh báo này không kết luận có sai phạm.";
        return List.of(RuleSupport.finding(ID, getVersion(), envelope, FindingCategory.EVIDENCE_INTEGRITY, severity, "EVIDENCE", evidenceId, hash,
                List.of(RuleSupport.fact("fileHash", hash, envelope),
                        RuleSupport.fact("earlierEvidenceIds", earlier.stream().map(row -> RuleSupport.code(row.evidenceId())).filter(Objects::nonNull).distinct().limit(MAX_LISTED_IDS).toList(), envelope),
                        RuleSupport.fact("earlierMilestoneIds", earlier.stream().map(row -> RuleSupport.code(row.milestoneId())).filter(Objects::nonNull).distinct().limit(MAX_LISTED_IDS).toList(), envelope),
                        RuleSupport.fact("earlierEvidenceCount", earlier.stream().map(EvidenceHashRow::evidenceId).distinct().count(), envelope),
                        RuleSupport.fact("otherCampaignCount", otherCampaigns, envelope)),
                explanation, RecommendedAction.REVIEW_EVIDENCE));
    }
}
