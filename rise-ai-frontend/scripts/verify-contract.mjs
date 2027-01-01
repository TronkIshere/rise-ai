import { readFileSync } from 'node:fs';
const url = new URL('../../rise-ai-backend/docs/api/openapi-v1.json', import.meta.url);
const spec = JSON.parse(readFileSync(url, 'utf8'));
const errors = [];
const media = spec.paths['/api/v1/campaign-media/uploads']?.post;
if (!media?.responses?.[201] || !media.responses[429]?.headers?.['Retry-After']
  || !spec.paths['/api/v1/campaign-media/uploads/{uploadId}']?.delete?.responses?.[204]
  || !spec.paths['/api/v1/campaigns/{id}/media/{mediaId}']?.get?.responses?.[200]?.content?.['image/webp'])
  errors.push('Missing UI-15B media contract');
const upload = spec.paths['/api/v1/campaigns/{campaignId}/milestone-images']?.post;
const binary = spec.paths['/api/v1/milestones/{id}/image/{imageId}']?.get;
if (upload?.requestBody?.content?.['multipart/form-data']?.schema?.properties?.file?.format !== 'binary'
    || !upload?.responses?.['201']) errors.push('Expected multipart milestone image upload and HTTP 201');
if (binary?.responses?.['200']?.content?.['image/webp']?.schema?.format !== 'binary')
  errors.push('Expected binary image/webp milestone response');
const endpoints = [
  ['/api/v1/auth/login','post'],
  ['/api/v1/auth/logout','post'],
  ['/api/v1/auth/me','get'],
  ['/api/v1/campaigns','get'],
  ['/api/v1/campaigns/slug/{slug}','get'],
  ['/api/v1/campaigns/{campaignId}/milestones','get'],
  ['/api/v1/campaigns/{id}','get'],
  ['/api/v1/campaigns/{campaignId}/donations','post'],
  ['/api/v1/donations/me','get'],
  ['/api/v1/donations/{id}/cancel','post'],
  ['/api/v1/donations/{id}/chain-disputes','post'],
  ['/api/v1/donations/{id}/chain-disputes/{milestoneId}','get'],
  ['/api/v1/transparency/campaigns/{campaignId}','get'],
  ['/api/v1/transparency/chain','get'],
  ['/api/v1/transparency/anchors','get'],
  ['/api/v1/transparency/activity','get'],
  ['/api/v1/transparency/reserves','get'],
  ['/api/v1/donations/{donationId}/refunds','post'],
  ['/api/v1/refunds/me','get'],
  ['/api/v1/refunds/{id}/cancel','post'],
  ['/api/v1/campaigns/{campaignId}/disputes','post'],
  ['/api/v1/disputes/me','get'],
  ['/api/v1/disputes/{id}','get'],
  ['/api/v1/disputes/{id}/messages','get'],
  ['/api/v1/disputes/{id}/messages','post'],
  ['/api/v1/disputes/{id}/withdraw','post'],
  ['/api/v1/organizations/mine','get'],
  ['/api/v1/organizations','post'],
  ['/api/v1/organizations/{id}','put'],
  ['/api/v1/organizations/{id}/submit-verification','post'],
  ['/api/v1/campaigns/mine','get'],
  ['/api/v1/campaigns','post'],
  ['/api/v1/campaigns/{id}','put'],
  ['/api/v1/campaigns/{id}/submit','post'],
  ['/api/v1/campaigns/{id}/publish','post'],
  ['/api/v1/campaigns/{campaignId}/milestones','post'],
  ['/api/v1/milestones/{id}','put'],
  ['/api/v1/milestones/{id}/start','post'],
  ['/api/v1/milestones/{milestoneId}/evidence','get'],
  ['/api/v1/milestones/{milestoneId}/evidence','post'],
  ['/api/v1/campaigns/{campaignId}/disbursements','get'],
  ['/api/v1/milestones/{milestoneId}/disbursements','post'],
  ['/api/v1/disbursements/{id}/resubmit','post'],
  ['/api/v1/disbursements/{id}/cancel','post'],
  ['/api/v1/admin/statistics','get'],
  ['/api/v1/organizations','get'],
  ['/api/v1/admin/organizations/{id}/verify','post'],
  ['/api/v1/admin/organizations/{id}/reject-verification','post'],
  ['/api/v1/campaigns/{id}/approve','post'],
  ['/api/v1/campaigns/{id}/reject','post'],
  ['/api/v1/campaigns/{id}/pause','post'],
  ['/api/v1/campaigns/{id}/resume','post'],
  ['/api/v1/campaigns/{id}/complete','post'],
  ['/api/v1/admin/donations','get'],
  ['/api/v1/admin/donations/{id}/confirm','post'],
  ['/api/v1/admin/donations/{id}/fail','post'],
  ['/api/v1/admin/refunds','get'],
  ['/api/v1/admin/refunds/{id}/approve','post'],
  ['/api/v1/admin/refunds/{id}/reject','post'],
  ['/api/v1/admin/refunds/{id}/record','post'],
  ['/api/v1/admin/disbursements','get'],
  ['/api/v1/disbursements/{id}/start-review','post'],
  ['/api/v1/disbursements/{id}/request-evidence','post'],
  ['/api/v1/disbursements/{id}/approve','post'],
  ['/api/v1/disbursements/{id}/reject','post'],
  ['/api/v1/disbursements/{id}/release','post'],
  ['/api/v1/disbursements/{id}/evidence','get'],
  ['/api/v1/evidence/{id}/accept','post'],
  ['/api/v1/evidence/{id}/reject','post'],
  ['/api/v1/admin/disputes','get'],
  ['/api/v1/admin/disputes/{id}/assign','post'],
  ['/api/v1/admin/disputes/{id}/resolve','post'],
  ['/api/v1/admin/escrow/reconciliation','get'],
  ['/api/v1/admin/escrow/reconciliation/runs','get'],
  ['/api/v1/admin/escrow/reconciliation/runs','post'],
  ['/api/v1/admin/escrow/reconciliation/runs/{id}','get'],
  ['/api/v1/admin/escrow/campaigns/{campaignId}/reconciliation','get'],
  ['/api/v1/admin/escrow/campaigns/{campaignId}/adjustments','post'],
  ['/api/v1/admin/escrow/campaigns/{campaignId}/settlements','post'],
  ['/api/v1/campaigns/{campaignId}/escrow','get'],
  ['/api/v1/campaigns/{campaignId}/escrow/ledger','get'],
  ['/api/v1/admin/adjustments','get'],
  ['/api/v1/admin/adjustments/{id}/approve','post'],
  ['/api/v1/admin/adjustments/{id}/reject','post'],
  ['/api/v1/admin/settlements','get'],
  ['/api/v1/admin/settlements/{id}/approve','post'],
  ['/api/v1/admin/settlements/{id}/reject','post'],
  ['/api/v1/admin/monitoring/findings','get'],
  ['/api/v1/admin/monitoring/findings/{id}','get'],
  ['/api/v1/admin/monitoring/findings/{id}/history','get'],
  ['/api/v1/admin/monitoring/findings/{id}/review','post'],
  ['/api/v1/admin/monitoring/findings/precision','get'],
  ['/api/v1/admin/audit-logs','get'],
  ['/api/v1/admin/monitoring/outbox/stats','get'],
  ['/api/v1/admin/monitoring/outbox','get'],
  ['/api/v1/admin/monitoring/outbox/{id}/requeue','post'],
  ['/api/v1/admin/monitoring/alerts/stats','get'],
  ['/api/v1/admin/monitoring/alerts','get'],
  ['/api/v1/admin/monitoring/alerts/{id}/requeue','post'],
];
for (const [path, method] of endpoints) {
  if (!spec.paths?.[path]?.[method]) errors.push(method + ' ' + path + ' missing');
}
if (!spec.paths?.['/api/v1/donations/{id}/chain-disputes']?.post?.responses?.[202]) {
  errors.push('donor chain dispute must document HTTP 202');
}
for (const [schema, fields] of Object.entries({
  LoginRequest: ['email','password'],
  TokenResponse: ['accessToken','refreshToken','user'],
  UserResponse: ['roles','email'],
  CampaignMediaChange: ['cover','gallery','expectedVersion'],
  CampaignResponse: ['media','version','slug','title','campaignStatus','targetAmount','coverImageUrl','funding','organization','problemStatement','solutionDescription','impactGoals'],
  FundingSummary: ['netRaised','totalDisbursed','progressPercent'],
  MilestoneImageChange: ['action','uploadId','expectedImageId'],
  MilestoneImageUpload: ['uploadId','width','height','expiresAt'],
  Image: ['id','width','height'],
  MilestoneResponse: ['id','image','sequenceNumber','milestoneStatus','plannedAmount','releasedAmount'],
  PageResponseCampaignResponse: ['data','currentPage','totalPages'],
  CreateDonationRequest: ['amount','anonymous','currency','donorMessage','paymentMethod','disputeRoot'],
  DonationResponse: ['id','donationStatus','campaignId','amount','refundedAmount','disputeRoot'],
  DonorChainDisputeResponse: ['donationId','milestoneId','status','openedAt','expiresAt','observedAt','relayStatus','relayTxHash'],
  OpenChainDisputeRequest: ['milestoneId','milestoneSecret','leafIndex','proof'],
  Transaction: ['action','referenceId','status','txHash','explorerUrl'],
  ChainConfigResponse: ['coSignerAddress'],
  TransparencyReport: ['onChain','anchors'],
  Anchor: ['kind','status','anchoredRoot','recomputedRoot','anchoredAt','anchoredRecordCount','currentRecordCount','txHash','explorerUrl'],
  ChainActivityResponse: ['onChain','available','items','nextPageToken','unrecordedCount'],
  Item: ['txHash','method','signer','from','timestamp','slot','success','check','rvndToBeneficiary','explorerUrl'],
  Disbursement: ['coSignedAt','chainStatus','disbursementId','requestCode','releaseTxHash','payoutTxHash','receiptConfirmedAt','openGuardianHolds'],
  ReservesResponse: ['onChain','available','attested','stale','attestedAt','bankBalance','heldAtAttestation','gap'],
  CreateRefundRequest: ['amount','reason'],
  RefundResponse: ['refundStatus','donationId','externalPaymentStatus'],
  OpenDisputeRequest: ['title','description','disputeType'],
  DisputeResponse: ['id','disputeStatus','openedBy','campaignId'],
  DisputeMessageRequest: ['message'],
  DisputeMessageResponse: ['authorId','message'],
  OrganizationRequest: ['name','organizationType','contactEmail'],
  OrganizationResponse: ['id','createdBy','verificationStatus','verificationNotes'],
  CampaignRequest: ['organizationId','title','targetAmount','startAt','endAt','beneficiaryCount','budgetBreakdown'],
  MilestoneRequest: ['imageChange','plannedAmount','startAt','dueAt','releaseConditions','expectedDeliverables'],
  EvidenceRequest: ['evidenceType','fileUrl','fileHash','externalReference'],
  EvidenceResponse: ['evidenceStatus','reviewNote'],
  CreateDisbursementRequest: ['amount','reason'],
  DisbursementResponse: ['requestStatus','simulated','requestReason'],
  SystemStatistics: ['pendingDonations','openRefundRequests','totalConfirmedContributions','simulated'],
  ReconciliationReport: ['consistent','stored','computedFromLedger'],
  ReconciliationRunResponse: ['runStatus','accountsChecked','inconsistentAccounts','findings'],
  EscrowSummary: ['simulated','availableBalance','totalReserved','totalRefunded'],
  LedgerEntryResponse: ['transactionType','direction','amount','status'],
  AdjustmentResponse: ['adjustmentStatus','direction','amount'],
  SettlementResponse: ['settlementStatus','amount','donationCount'],
  VerificationDecisionRequest: ['notes'],
  RequiredReasonRequest: ['reason'],
  ResolveDisputeRequest: ['outcome','resolution'],
  FindingResponse: ['id','ruleId','severity','reviewStatus','advisoryOnly','facts','reviewedBy'],
  FindingDetailResponse: ['finding','occurrences'],
  OccurrenceResponse: ['sourceEventId','observedAt','aiNote'],
  ReviewFindingRequest: ['status','note'],
  StatusHistoryResponse: ['fromStatus','toStatus','reason','changedBy'],
  RulePrecisionResponse: ['ruleId','total','precision'],
  AuditLogResponse: ['actorUserId','entityId','action','metadata','correlationId'],
  OutboxEventResponse: ['status','attempts','lastError'],
  OutboxStatsResponse: ['relayEnabled','pending','failed'],
  AlertResponse: ['status','attempts','lastError'],
  AlertStatsResponse: ['webhookConfigured','failed'],
})) {
  const props = spec.components?.schemas?.[schema]?.properties;
  for (const field of fields) if (!props?.[field]) errors.push(schema + '.' + field + ' missing');
}
if (spec.components?.schemas?.ReservesResponse?.properties?.stale?.type !== 'boolean') {
  errors.push('ReservesResponse.stale must be boolean');
}
const roles = spec.components?.schemas?.UserResponse?.properties?.roles?.items?.enum ?? [];
for (const role of ['ADMIN','DONOR','CAMPAIGN_CREATOR']) {
  if (!roles.includes(role)) errors.push('role ' + role + ' missing');
}

const queryParams = spec.paths['/api/v1/campaigns']?.get?.parameters ?? [];
for (const param of ['status','q','category','pageable']) {
  if (!queryParams.some((entry) => entry.name === param)) errors.push('campaign search param ' + param + ' missing');
}

if (errors.length) {
  console.error('Contract FAILED: ' + errors.join('; '));
  process.exit(1);
}
console.log('Backend contract PASS (' + Object.keys(spec.paths).length + ' paths)');
