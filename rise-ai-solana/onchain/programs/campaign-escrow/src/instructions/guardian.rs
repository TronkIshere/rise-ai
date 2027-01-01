//! The guardian is independent of the platform: it can hold releases and attest reserves, and it cannot move funds.
use anchor_lang::prelude::*;

use crate::constants::*;
use crate::error::EscrowError;
use crate::event::{GuardianHoldLifted, GuardianHoldPlaced, ReservesAttested};
use crate::state::{Campaign, Config, GuardianHold, RecordId, ReserveAttestation};

#[derive(Accounts)]
#[instruction(milestone_id: RecordId, hold_id: RecordId)]
pub struct PlaceGuardianHold<'info> {
    #[account(mut)]
    pub guardian: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = guardian @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(init, payer = guardian, space = 8 + GuardianHold::INIT_SPACE, seeds = [GUARDIAN_HOLD_SEED, campaign.key().as_ref(), &hold_id], bump)]
    pub guardian_hold: Box<Account<'info, GuardianHold>>,
    pub system_program: Program<'info, System>,
}

pub(crate) fn place_guardian_hold(ctx: Context<PlaceGuardianHold>, milestone_id: RecordId, hold_id: RecordId, reason_hash: [u8; 32]) -> Result<()> {
    let campaign_key = ctx.accounts.campaign.key();
    let campaign = &mut ctx.accounts.campaign;
    campaign.milestone_mut(&milestone_id)?.open_holds += 1;
    let now = Clock::get()?.unix_timestamp;
    let hold = &mut ctx.accounts.guardian_hold;
    hold.campaign = campaign_key;
    hold.hold_id = hold_id;
    hold.milestone_id = milestone_id;
    hold.open = true;
    hold.placed_at = now;
    hold.expires_at = now + GUARDIAN_HOLD_MAX;
    hold.reason_hash = reason_hash;
    emit!(GuardianHoldPlaced { campaign_id: campaign.id, milestone_id, hold_id, reason_hash, expires_at: hold.expires_at });
    Ok(())
}

#[derive(Accounts)]
pub struct LiftGuardianHold<'info> {
    pub lifter: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut, has_one = campaign @ EscrowError::WrongCampaign)]
    pub guardian_hold: Box<Account<'info, GuardianHold>>,
}

/// The guardian may lift a hold at any time; anyone may once it has expired.
pub(crate) fn lift_guardian_hold(ctx: Context<LiftGuardianHold>) -> Result<()> {
    let lifted_by = ctx.accounts.lifter.key();
    let hold = &mut ctx.accounts.guardian_hold;
    require!(hold.open, EscrowError::InvalidRecordStatus);
    let expired = Clock::get()?.unix_timestamp >= hold.expires_at;
    require!(expired || lifted_by == ctx.accounts.config.guardian, EscrowError::NotExpired);
    hold.open = false;
    let campaign = &mut ctx.accounts.campaign;
    campaign.milestone_mut(&hold.milestone_id)?.open_holds -= 1;
    emit!(GuardianHoldLifted { campaign_id: campaign.id, milestone_id: hold.milestone_id, hold_id: hold.hold_id, lifted_by, expired });
    Ok(())
}

#[derive(Accounts)]
pub struct AttestReserves<'info> {
    pub guardian: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = guardian @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
}

/// A bank balance below `total_held` is a public reserve gap.
pub(crate) fn attest_reserves(ctx: Context<AttestReserves>, period: u64, bank_balance: u64, statement_hash: [u8; 32]) -> Result<()> {
    require!(statement_hash != [0; 32], EscrowError::ZeroHash);
    let attester = ctx.accounts.guardian.key();
    let config = &mut ctx.accounts.config;
    require!(period > config.reserves.period, EscrowError::BadTerms);
    let held = config.total_held;
    config.reserves = ReserveAttestation {
        period,
        attested_at: Clock::get()?.unix_timestamp,
        attester,
        bank_balance,
        held_at_attestation: held,
        statement_hash,
    };
    emit!(ReservesAttested { period, attester, bank_balance, held, statement_hash });
    Ok(())
}
