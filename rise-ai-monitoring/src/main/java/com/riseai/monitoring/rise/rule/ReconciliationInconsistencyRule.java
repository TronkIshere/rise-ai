package com.riseai.monitoring.rise.rule;

import com.riseai.monitoring.core.event.Severity;
import com.riseai.monitoring.core.finding.Finding;
import com.riseai.monitoring.core.finding.FindingCategory;
import com.riseai.monitoring.core.finding.RecommendedAction;
import com.riseai.monitoring.rise.RiseEnvelope;
import com.riseai.monitoring.rise.RiseEventTypes;
import com.riseai.monitoring.rise.RiseFindingRule;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class ReconciliationInconsistencyRule implements RiseFindingRule {
    public static final String ID = "rise.ledger.reconciliation-inconsistent";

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
        return "LG-01: an escrow reconciliation run found inconsistencies or failed";
    }

    @Override
    public List<Finding> evaluate(RiseEnvelope envelope) {
        if (!envelope.is(RiseEventTypes.RECONCILIATION_RUN_COMPLETED)) {
            return List.of();
        }
        String status = envelope.text("runStatus");
        String runId = envelope.text("runId");
        if (!RuleSupport.validId(runId) || !("INCONSISTENT".equals(status) || "FAILED".equals(status))) {
            return List.of();
        }
        boolean inconsistent = "INCONSISTENT".equals(status);
        String explanation = inconsistent
                ? "Đối soát ký quỹ phát hiện " + envelope.number("inconsistentAccounts", 0) + " trên " + envelope.number("accountsChecked", 0)
                + " tài khoản có số dư lưu trữ khác với sổ cái. Cần kiểm tra sổ sách trước khi giải ngân tiếp."
                : "Một lượt đối soát ký quỹ bị lỗi, nên lượt này chưa xác nhận được sổ cái có khớp hay không.";
        return List.of(RuleSupport.finding(ID, getVersion(), envelope, FindingCategory.LEDGER_INTEGRITY,
                inconsistent ? Severity.CRITICAL : Severity.HIGH, "RECONCILIATION_RUN", runId, null,
                List.of(RuleSupport.fact("runStatus", status, envelope), RuleSupport.fact("runCode", RuleSupport.code(envelope.text("runCode")), envelope),
                        RuleSupport.fact("accountsChecked", envelope.number("accountsChecked", 0), envelope),
                        RuleSupport.fact("inconsistentAccounts", envelope.number("inconsistentAccounts", 0), envelope)),
                explanation, RecommendedAction.CHECK_RECONCILIATION));
    }
}
