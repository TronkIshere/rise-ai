pub const CONFIG_SEED: &[u8] = b"config";
pub const VAULT_SEED: &[u8] = b"vault";
pub const CAMPAIGN_SEED: &[u8] = b"campaign";
pub const CONTRIBUTION_SEED: &[u8] = b"contribution";
pub const EVIDENCE_SEED: &[u8] = b"evidence";
pub const EVIDENCE_HASH_SEED: &[u8] = b"evidence-hash";
pub const DISPUTE_SEED: &[u8] = b"dispute";
pub const DONOR_DISPUTE_SEED: &[u8] = b"donor-dispute";
pub const GUARDIAN_HOLD_SEED: &[u8] = b"guardian-hold";
pub const RESERVATION_SEED: &[u8] = b"reservation";
pub const REFUND_SEED: &[u8] = b"refund";
pub const SETTLEMENT_SEED: &[u8] = b"settlement";
pub const ADJUSTMENT_SEED: &[u8] = b"adjustment";
pub const HISTORY_ANCHOR_SEED: &[u8] = b"history-anchor";

const DAY: i64 = 86_400;

/// An opening transaction carries every milestone, and a Solana transaction holds 1,232 bytes.
pub const MAX_MILESTONES: usize = 32;
/// Enough for a Merkle tree over `MAX_MILESTONES` leaves.
pub const MAX_PROOF_LENGTH: usize = 5;
pub const TOKEN_DECIMALS: u8 = 2;
pub const MAX_RELEASE_DELAY: i64 = 30 * DAY;
/// After this long anyone may lift a guardian hold, so a lost guardian key cannot freeze a milestone forever.
pub const GUARDIAN_HOLD_MAX: i64 = 14 * DAY;
/// A donor dispute blocks a milestone this long unless the guardian closes it earlier.
pub const DONOR_DISPUTE_MAX: i64 = 7 * DAY;
