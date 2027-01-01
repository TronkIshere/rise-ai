use anchor_lang::prelude::*;

#[error_code]
pub enum EscrowError {
    #[msg("the signer does not hold the role this instruction needs")]
    NotAuthorized,
    #[msg("the platform, the guardian and the co-signer must be separate wallets")]
    RoleConflict,
    #[msg("the campaign terms are invalid")]
    BadTerms,
    #[msg("the amount must be positive")]
    BadAmount,
    #[msg("a hash must not be zero")]
    ZeroHash,
    #[msg("rVND must be a plain Token-2022 mint with 2 decimals, controlled only by this program")]
    BadMint,
    #[msg("the escrow is paused")]
    Paused,
    #[msg("the campaign's status does not allow this")]
    InvalidEscrowStatus,
    #[msg("the milestone does not belong to this campaign")]
    UnknownMilestone,
    #[msg("the record does not belong to this campaign")]
    WrongCampaign,
    #[msg("the record's status does not allow this")]
    InvalidRecordStatus,
    #[msg("the record already exists")]
    AlreadyRecorded,
    #[msg("the campaign does not have enough available funds")]
    InsufficientAvailable,
    #[msg("the amount exceeds the milestone's planned budget")]
    ExceedsPlanned,
    #[msg("the amount exceeds what this donation can still be refunded")]
    ExceedsRefundable,
    #[msg("open reservations must be closed first")]
    OutstandingReservations,
    #[msg("the milestone has no accepted evidence")]
    MissingAcceptedEvidence,
    #[msg("the milestone has an open dispute")]
    MilestoneDisputed,
    #[msg("the guardian holds this milestone")]
    MilestoneHeld,
    #[msg("the approver must differ from the wallet that reserved the funds")]
    SameActor,
    #[msg("the independent co-signer has not consented to this request")]
    NotCoSigned,
    #[msg("the objection window is still open")]
    ReleaseNotDue,
    #[msg("only the guardian may do this before the expiry")]
    NotExpired,
    #[msg("only the campaign's beneficiary may confirm the receipt")]
    NotBeneficiary,
    #[msg("the donor's dispute proof is invalid")]
    BadDisputeProof,
    #[msg("the previous root is not the latest anchored root")]
    StalePreviousRoot,
    #[msg("the record count may not decrease")]
    RecordCountDecreased,
    #[msg("the balance identity does not hold")]
    InvariantViolated,
}
