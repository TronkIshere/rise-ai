use anchor_lang::prelude::*;

use crate::state::{EscrowStatus, HistoryKind, RecordId};

#[event]
pub struct CampaignOpened { pub campaign_id: RecordId, pub beneficiary: Pubkey, pub target: u64, pub release_delay: i64, pub milestone_count: u8 }
#[event]
pub struct EscrowStatusChanged { pub campaign_id: RecordId, pub previous: EscrowStatus, pub current: EscrowStatus }
#[event]
pub struct ContributionConfirmed { pub campaign_id: RecordId, pub donation_id: RecordId, pub amount: u64, pub dispute_root: [u8; 32] }
#[event]
pub struct EvidenceAnchored { pub campaign_id: RecordId, pub milestone_id: RecordId, pub evidence_id: RecordId, pub content_hash: [u8; 32], pub first_evidence_id: RecordId }
#[event]
pub struct EvidenceDecided { pub campaign_id: RecordId, pub milestone_id: RecordId, pub evidence_id: RecordId, pub accepted: bool }
#[event]
pub struct DisputeOpened { pub campaign_id: RecordId, pub milestone_id: RecordId, pub dispute_id: RecordId }
#[event]
pub struct DisputeClosed { pub campaign_id: RecordId, pub milestone_id: RecordId, pub dispute_id: RecordId }
#[event]
pub struct DonorDisputeOpened { pub campaign_id: RecordId, pub milestone_id: RecordId, pub donation_id: RecordId, pub expires_at: i64 }
#[event]
pub struct DonorDisputeClosed { pub campaign_id: RecordId, pub milestone_id: RecordId, pub donation_id: RecordId, pub closed_by: Pubkey, pub expired: bool }
#[event]
pub struct FundsReserved { pub campaign_id: RecordId, pub milestone_id: RecordId, pub request_id: RecordId, pub amount: u64 }
#[event]
pub struct ReservationCancelled { pub campaign_id: RecordId, pub milestone_id: RecordId, pub request_id: RecordId, pub amount: u64 }
#[event]
pub struct ReleaseCoSigned { pub campaign_id: RecordId, pub milestone_id: RecordId, pub request_id: RecordId, pub co_signer: Pubkey }
#[event]
pub struct ReleaseQueued { pub campaign_id: RecordId, pub milestone_id: RecordId, pub request_id: RecordId, pub amount: u64, pub release_at: i64 }
#[event]
pub struct FundsReleased { pub campaign_id: RecordId, pub milestone_id: RecordId, pub request_id: RecordId, pub amount: u64, pub beneficiary: Pubkey }
#[event]
pub struct PayoutRecorded { pub campaign_id: RecordId, pub request_id: RecordId, pub bank_reference_hash: [u8; 32] }
#[event]
pub struct ReceiptConfirmed { pub campaign_id: RecordId, pub request_id: RecordId, pub beneficiary: Pubkey }
#[event]
pub struct GuardianHoldPlaced { pub campaign_id: RecordId, pub milestone_id: RecordId, pub hold_id: RecordId, pub reason_hash: [u8; 32], pub expires_at: i64 }
#[event]
pub struct GuardianHoldLifted { pub campaign_id: RecordId, pub milestone_id: RecordId, pub hold_id: RecordId, pub lifted_by: Pubkey, pub expired: bool }
#[event]
pub struct ReservesAttested { pub period: u64, pub attester: Pubkey, pub bank_balance: u64, pub held: u64, pub statement_hash: [u8; 32] }
#[event]
pub struct RefundReserved { pub campaign_id: RecordId, pub donation_id: RecordId, pub refund_id: RecordId, pub amount: u64 }
#[event]
pub struct RefundReservationReleased { pub campaign_id: RecordId, pub donation_id: RecordId, pub refund_id: RecordId, pub amount: u64 }
#[event]
pub struct RefundRecorded { pub campaign_id: RecordId, pub donation_id: RecordId, pub refund_id: RecordId, pub amount: u64 }
#[event]
pub struct SettlementRefundRecorded { pub campaign_id: RecordId, pub settlement_id: RecordId, pub donation_id: RecordId, pub amount: u64 }
#[event]
pub struct AdjustmentApplied { pub campaign_id: RecordId, pub adjustment_id: RecordId, pub credit: bool, pub amount: u64 }
#[event]
pub struct HistoryAnchored { pub kind: HistoryKind, pub sequence: u64, pub root: [u8; 32], pub previous_root: [u8; 32], pub record_count: u64 }
#[event]
pub struct PauseChanged { pub paused: bool }
#[event]
pub struct RolesChanged { pub admin: Pubkey, pub operator: Pubkey, pub approver: Pubkey, pub guardian: Pubkey, pub co_signer: Pubkey }
