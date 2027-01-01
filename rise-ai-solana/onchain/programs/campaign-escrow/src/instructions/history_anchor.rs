use anchor_lang::prelude::*;

use crate::constants::*;
use crate::error::EscrowError;
use crate::event::HistoryAnchored;
use crate::state::{Config, HistoryAnchor, HistoryKind};

#[derive(Accounts)]
#[instruction(kind: HistoryKind)]
pub struct AnchorHistory<'info> {
    #[account(mut)]
    pub operator: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = operator @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(init_if_needed, payer = operator, space = 8 + HistoryAnchor::INIT_SPACE, seeds = [HISTORY_ANCHOR_SEED, &[kind as u8]], bump)]
    pub history_anchor: Box<Account<'info, HistoryAnchor>>,
    pub system_program: Program<'info, System>,
}

/// Only Merkle roots are stored, never personal data. Nothing in the escrow reads them: monitoring stays advisory.
pub(crate) fn anchor_history(ctx: Context<AnchorHistory>, kind: HistoryKind, root: [u8; 32], previous_root: [u8; 32], record_count: u64) -> Result<()> {
    require!(root != [0; 32], EscrowError::ZeroHash);
    let anchor = &mut ctx.accounts.history_anchor;
    require!(previous_root == anchor.root, EscrowError::StalePreviousRoot);
    require!(record_count > 0 && record_count >= anchor.record_count, EscrowError::RecordCountDecreased);
    let sequence = anchor.count;
    anchor.kind = kind as u8;
    anchor.count += 1;
    anchor.root = root;
    anchor.record_count = record_count;
    anchor.anchored_at = Clock::get()?.unix_timestamp;
    emit!(HistoryAnchored { kind, sequence, root, previous_root, record_count });
    Ok(())
}
