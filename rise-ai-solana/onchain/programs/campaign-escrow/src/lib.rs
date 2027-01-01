//! Milestone escrow for Rise AI charity campaigns. The platform proposes, an independent co-signer consents, a public
//! objection window lets donors and an independent guardian object, and only then can funds reach the campaign's fixed
//! beneficiary. Amounts are simulated. Monitoring and AI hold no role here.
use anchor_lang::prelude::*;

pub mod constants;
pub mod error;
pub mod event;
pub mod instructions;
pub mod state;
mod token_supply;

pub use instructions::*;
pub use state::{EscrowStatus, HistoryKind, RecordId};

declare_id!("Fa9njiz2Bu2GqVHd4DYCoTrh1dLF9mHQ1V9Ri1QWy4fV");

#[program]
pub mod campaign_escrow {
    use super::*;

    pub fn initialize(ctx: Context<Initialize>, args: InitializeArgs) -> Result<()> {
        instructions::administration::initialize(ctx, args)
    }

    pub fn set_paused(ctx: Context<Administer>, paused: bool) -> Result<()> {
        instructions::administration::set_paused(ctx, paused)
    }

    pub fn set_platform_signers(ctx: Context<Administer>, operator: Pubkey, approver: Pubkey) -> Result<()> {
        instructions::administration::set_platform_signers(ctx, operator, approver)
    }

    pub fn hand_over_guardian(ctx: Context<HandOverGuardian>) -> Result<()> {
        instructions::administration::hand_over_guardian(ctx)
    }

    pub fn hand_over_co_signer(ctx: Context<HandOverCoSigner>) -> Result<()> {
        instructions::administration::hand_over_co_signer(ctx)
    }

    pub fn open_campaign(
        ctx: Context<OpenCampaign>,
        campaign_id: RecordId,
        beneficiary: Pubkey,
        target: u64,
        release_delay: i64,
        milestones: Vec<MilestonePlan>,
    ) -> Result<()> {
        instructions::campaign::open_campaign(ctx, campaign_id, beneficiary, target, release_delay, milestones)
    }

    pub fn change_campaign_status(ctx: Context<ChangeCampaignStatus>, next: EscrowStatus) -> Result<()> {
        instructions::campaign::change_campaign_status(ctx, next)
    }

    pub fn record_contribution(ctx: Context<RecordContribution>, donation_id: RecordId, amount: u64, dispute_root: [u8; 32]) -> Result<()> {
        instructions::contribution::record_contribution(ctx, donation_id, amount, dispute_root)
    }

    pub fn anchor_evidence(ctx: Context<AnchorEvidence>, milestone_id: RecordId, evidence_id: RecordId, content_hash: [u8; 32]) -> Result<()> {
        instructions::evidence::anchor_evidence(ctx, milestone_id, evidence_id, content_hash)
    }

    pub fn decide_evidence(ctx: Context<DecideEvidence>, accepted: bool) -> Result<()> {
        instructions::evidence::decide_evidence(ctx, accepted)
    }

    pub fn open_dispute(ctx: Context<OpenDispute>, milestone_id: RecordId, dispute_id: RecordId) -> Result<()> {
        instructions::dispute::open_dispute(ctx, milestone_id, dispute_id)
    }

    pub fn close_dispute(ctx: Context<CloseDispute>) -> Result<()> {
        instructions::dispute::close_dispute(ctx)
    }

    pub fn open_donor_dispute(
        ctx: Context<OpenDonorDispute>,
        milestone_id: RecordId,
        milestone_secret: [u8; 32],
        leaf_index: u8,
        proof: Vec<[u8; 32]>,
    ) -> Result<()> {
        instructions::donor_dispute::open_donor_dispute(ctx, milestone_id, milestone_secret, leaf_index, proof)
    }

    pub fn close_donor_dispute(ctx: Context<CloseDonorDispute>) -> Result<()> {
        instructions::donor_dispute::close_donor_dispute(ctx)
    }

    pub fn reserve_funds(ctx: Context<ReserveFunds>, milestone_id: RecordId, request_id: RecordId, amount: u64) -> Result<()> {
        instructions::disbursement::reserve_funds(ctx, milestone_id, request_id, amount)
    }

    pub fn cancel_reservation(ctx: Context<OperateReservation>) -> Result<()> {
        instructions::disbursement::cancel_reservation(ctx)
    }

    pub fn co_sign_release(ctx: Context<CoSignRelease>) -> Result<()> {
        instructions::disbursement::co_sign_release(ctx)
    }

    pub fn queue_release(ctx: Context<QueueRelease>) -> Result<()> {
        instructions::disbursement::queue_release(ctx)
    }

    pub fn execute_release(ctx: Context<ExecuteRelease>) -> Result<()> {
        instructions::disbursement::execute_release(ctx)
    }

    pub fn record_payout(ctx: Context<OperateReservation>, bank_reference_hash: [u8; 32]) -> Result<()> {
        instructions::disbursement::record_payout(ctx, bank_reference_hash)
    }

    pub fn confirm_receipt(ctx: Context<ConfirmReceipt>) -> Result<()> {
        instructions::disbursement::confirm_receipt(ctx)
    }

    pub fn place_guardian_hold(ctx: Context<PlaceGuardianHold>, milestone_id: RecordId, hold_id: RecordId, reason_hash: [u8; 32]) -> Result<()> {
        instructions::guardian::place_guardian_hold(ctx, milestone_id, hold_id, reason_hash)
    }

    pub fn lift_guardian_hold(ctx: Context<LiftGuardianHold>) -> Result<()> {
        instructions::guardian::lift_guardian_hold(ctx)
    }

    pub fn attest_reserves(ctx: Context<AttestReserves>, period: u64, bank_balance: u64, statement_hash: [u8; 32]) -> Result<()> {
        instructions::guardian::attest_reserves(ctx, period, bank_balance, statement_hash)
    }

    pub fn reserve_refund(ctx: Context<ReserveRefund>, refund_id: RecordId, amount: u64) -> Result<()> {
        instructions::refund::reserve_refund(ctx, refund_id, amount)
    }

    pub fn release_refund_reservation(ctx: Context<ReleaseRefundReservation>) -> Result<()> {
        instructions::refund::release_refund_reservation(ctx)
    }

    pub fn record_refund(ctx: Context<RecordRefund>) -> Result<()> {
        instructions::refund::record_refund(ctx)
    }

    pub fn record_settlement_refund(ctx: Context<RecordSettlementRefund>, settlement_id: RecordId, amount: u64) -> Result<()> {
        instructions::settlement::record_settlement_refund(ctx, settlement_id, amount)
    }

    pub fn record_adjustment(ctx: Context<RecordAdjustment>, adjustment_id: RecordId, credit: bool, amount: u64) -> Result<()> {
        instructions::settlement::record_adjustment(ctx, adjustment_id, credit, amount)
    }

    pub fn anchor_history(
        ctx: Context<AnchorHistory>,
        kind: HistoryKind,
        root: [u8; 32],
        previous_root: [u8; 32],
        record_count: u64,
    ) -> Result<()> {
        instructions::history_anchor::anchor_history(ctx, kind, root, previous_root, record_count)
    }
}
