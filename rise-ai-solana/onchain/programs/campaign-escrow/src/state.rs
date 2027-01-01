use anchor_lang::prelude::*;

use crate::error::EscrowError;

/// A backend UUID in its 16 raw bytes.
pub type RecordId = [u8; 16];

#[account]
#[derive(InitSpace)]
pub struct Config {
    pub admin: Pubkey,
    pub operator: Pubkey,
    pub approver: Pubkey,
    pub guardian: Pubkey,
    pub co_signer: Pubkey,
    pub mint: Pubkey,
    pub min_release_delay: i64,
    /// Sum of every campaign's held balance, in rVND base units.
    pub total_held: u64,
    pub paused: bool,
    pub reserves: ReserveAttestation,
    pub bump: u8,
    pub vault_bump: u8,
}

impl Config {
    /// Three separate parties: the platform (admin, operator, approver), the guardian and the co-signer.
    pub fn check_roles(&self) -> Result<()> {
        let platform = [self.admin, self.operator, self.approver];
        require!(self.operator != self.approver, EscrowError::RoleConflict);
        require!(self.guardian != self.co_signer, EscrowError::RoleConflict);
        require!(!platform.contains(&self.guardian) && !platform.contains(&self.co_signer), EscrowError::RoleConflict);
        require!(![self.operator, self.approver, self.guardian, self.co_signer].contains(&Pubkey::default()), EscrowError::RoleConflict);
        Ok(())
    }

    pub fn require_running(&self) -> Result<()> {
        require!(!self.paused, EscrowError::Paused);
        Ok(())
    }
}

/// What the guardian saw on the escrow bank account, next to `total_held` at that moment. A period of zero means never attested.
#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Default, InitSpace)]
pub struct ReserveAttestation {
    pub period: u64,
    pub attested_at: i64,
    pub attester: Pubkey,
    pub bank_balance: u64,
    pub held_at_attestation: u64,
    pub statement_hash: [u8; 32],
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum EscrowStatus {
    Active,
    Frozen,
    Settlement,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, Debug, InitSpace)]
pub struct Milestone {
    pub id: [u8; 16],
    pub planned: u64,
    pub reserved: u64,
    pub released: u64,
    pub open_disputes: u16,
    pub open_donor_disputes: u16,
    pub open_holds: u16,
    pub accepted_evidence: u16,
}

impl Milestone {
    pub fn require_unblocked(&self) -> Result<()> {
        require!(self.open_disputes == 0 && self.open_donor_disputes == 0, EscrowError::MilestoneDisputed);
        require!(self.open_holds == 0, EscrowError::MilestoneHeld);
        Ok(())
    }
}

#[account]
pub struct Campaign {
    pub id: [u8; 16],
    pub status: EscrowStatus,
    pub beneficiary: Pubkey,
    pub release_delay: i64,
    pub confirmed: u64,
    pub available: u64,
    pub reserved: u64,
    pub refund_reserved: u64,
    pub disbursed: u64,
    pub refunded: u64,
    pub adjustment_credits: u64,
    pub adjustment_debits: u64,
    pub bump: u8,
    pub milestones: Vec<Milestone>,
}

impl Campaign {
    pub const fn space(milestones: usize) -> usize {
        8 + 16 + 1 + 32 + 8 + 8 * 8 + 1 + 4 + milestones * Milestone::INIT_SPACE
    }

    pub fn milestone_mut(&mut self, id: &RecordId) -> Result<&mut Milestone> {
        self.milestones.iter_mut().find(|m| m.id == *id).ok_or_else(|| error!(EscrowError::UnknownMilestone))
    }

    pub fn require_active(&self) -> Result<()> {
        require!(self.status == EscrowStatus::Active, EscrowError::InvalidEscrowStatus);
        Ok(())
    }

    /// The same identity as the backend ledger's `ck_escrow_balance_identity` check.
    pub fn check_identity(&self) -> Result<()> {
        let received = self.confirmed as u128 + self.adjustment_credits as u128;
        let accounted = [self.available, self.reserved, self.refund_reserved, self.disbursed, self.refunded, self.adjustment_debits]
            .iter()
            .map(|amount| *amount as u128)
            .sum::<u128>();
        require!(received == accounted, EscrowError::InvariantViolated);
        Ok(())
    }
}

#[account]
#[derive(InitSpace)]
pub struct Contribution {
    pub campaign: Pubkey,
    pub donation_id: [u8; 16],
    pub amount: u64,
    pub refunded: u64,
    pub refund_reserved: u64,
    /// Merkle root of the donor's per-milestone dispute leaves. Zero means the donor holds no on-chain dispute right.
    pub dispute_root: [u8; 32],
}

impl Contribution {
    pub fn refundable(&self) -> u64 {
        self.amount - self.refunded - self.refund_reserved
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum EvidenceStatus {
    Submitted,
    Accepted,
    Rejected,
}

#[account]
#[derive(InitSpace)]
pub struct Evidence {
    pub campaign: Pubkey,
    pub evidence_id: [u8; 16],
    pub milestone_id: [u8; 16],
    pub status: EvidenceStatus,
    pub content_hash: [u8; 32],
    pub anchored_at: i64,
}

/// The first evidence that used a content hash, so reuse is visible. Reuse can be legitimate; it only prompts a review.
#[account]
#[derive(InitSpace)]
pub struct EvidenceHash {
    pub recorded: bool,
    pub first_evidence_id: [u8; 16],
}

#[account]
#[derive(InitSpace)]
pub struct Dispute {
    pub campaign: Pubkey,
    pub dispute_id: [u8; 16],
    pub milestone_id: [u8; 16],
    pub open: bool,
}

#[account]
#[derive(InitSpace)]
pub struct DonorDispute {
    pub campaign: Pubkey,
    pub donation_id: [u8; 16],
    pub milestone_id: [u8; 16],
    pub open: bool,
    pub opened_at: i64,
    pub expires_at: i64,
}

#[account]
#[derive(InitSpace)]
pub struct GuardianHold {
    pub campaign: Pubkey,
    pub hold_id: [u8; 16],
    pub milestone_id: [u8; 16],
    pub open: bool,
    pub placed_at: i64,
    pub expires_at: i64,
    /// Points to the guardian's public statement, kept off-chain.
    pub reason_hash: [u8; 32],
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum ReservationStatus {
    Reserved,
    Queued,
    Released,
    Cancelled,
}

/// One disbursement request from reservation to the beneficiary's receipt. Times of zero mean "not yet".
#[account]
#[derive(InitSpace)]
pub struct Reservation {
    pub campaign: Pubkey,
    pub request_id: [u8; 16],
    pub milestone_id: [u8; 16],
    pub status: ReservationStatus,
    pub amount: u64,
    pub reserved_by: Pubkey,
    pub co_signer: Pubkey,
    pub co_signed_at: i64,
    pub release_at: i64,
    pub bank_reference_hash: [u8; 32],
    pub payout_recorded_at: i64,
    pub receipt_confirmed_at: i64,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
pub enum RefundStatus {
    Reserved,
    Cancelled,
    Recorded,
}

#[account]
#[derive(InitSpace)]
pub struct Refund {
    pub campaign: Pubkey,
    pub contribution: Pubkey,
    pub refund_id: [u8; 16],
    pub amount: u64,
    pub status: RefundStatus,
}

/// Exists once an approved settlement refund or adjustment was applied, so it can never be applied twice.
#[account]
#[derive(InitSpace)]
pub struct AppliedOperation {
    pub campaign: Pubkey,
    pub amount: u64,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, Debug, InitSpace)]
#[repr(u8)]
pub enum HistoryKind {
    Ledger,
    Audit,
    Findings,
}

/// Latest commitment to one off-chain history. Every anchor names the root it follows, so history cannot be rewritten or forked.
#[account]
#[derive(InitSpace)]
pub struct HistoryAnchor {
    pub kind: u8,
    pub count: u64,
    pub root: [u8; 32],
    pub record_count: u64,
    pub anchored_at: i64,
}
