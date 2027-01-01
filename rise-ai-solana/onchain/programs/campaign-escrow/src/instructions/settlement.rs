//! Proposal and dual control stay in the backend (ADR-006); only the approved effect lands here.
use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::*;
use crate::error::EscrowError;
use crate::event::{AdjustmentApplied, SettlementRefundRecorded};
use crate::state::{AppliedOperation, Campaign, Config, Contribution, EscrowStatus, RecordId};
use crate::token_supply::{burn_from_vault, mint_to_vault};

#[derive(Accounts)]
#[instruction(settlement_id: RecordId)]
pub struct RecordSettlementRefund<'info> {
    #[account(mut)]
    pub approver: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = mint, has_one = approver @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut, has_one = campaign @ EscrowError::WrongCampaign)]
    pub contribution: Box<Account<'info, Contribution>>,
    #[account(init, payer = approver, space = 8 + AppliedOperation::INIT_SPACE,
        seeds = [SETTLEMENT_SEED, campaign.key().as_ref(), &settlement_id, &contribution.donation_id], bump)]
    pub applied: Box<Account<'info, AppliedOperation>>,
    #[account(mut)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(mut, seeds = [VAULT_SEED], bump = config.vault_bump)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

pub(crate) fn record_settlement_refund(ctx: Context<RecordSettlementRefund>, settlement_id: RecordId, amount: u64) -> Result<()> {
    require!(amount > 0, EscrowError::BadAmount);
    let campaign_key = ctx.accounts.campaign.key();
    let campaign = &mut ctx.accounts.campaign;
    require!(campaign.status == EscrowStatus::Settlement, EscrowError::InvalidEscrowStatus);
    let contribution = &mut ctx.accounts.contribution;
    require!(amount <= contribution.refundable(), EscrowError::ExceedsRefundable);
    require!(campaign.available >= amount, EscrowError::InsufficientAvailable);
    contribution.refunded += amount;
    campaign.available -= amount;
    campaign.refunded += amount;
    campaign.check_identity()?;
    ctx.accounts.config.total_held -= amount;
    ctx.accounts.applied.campaign = campaign_key;
    ctx.accounts.applied.amount = amount;
    emit!(SettlementRefundRecorded { campaign_id: campaign.id, settlement_id, donation_id: contribution.donation_id, amount });

    let accounts = &ctx.accounts;
    burn_from_vault(&accounts.config, &accounts.mint, &accounts.vault, &accounts.token_program, amount)
}

#[derive(Accounts)]
#[instruction(adjustment_id: RecordId)]
pub struct RecordAdjustment<'info> {
    #[account(mut)]
    pub approver: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = mint, has_one = approver @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(init, payer = approver, space = 8 + AppliedOperation::INIT_SPACE, seeds = [ADJUSTMENT_SEED, campaign.key().as_ref(), &adjustment_id], bump)]
    pub applied: Box<Account<'info, AppliedOperation>>,
    #[account(mut)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(mut, seeds = [VAULT_SEED], bump = config.vault_bump)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

pub(crate) fn record_adjustment(ctx: Context<RecordAdjustment>, adjustment_id: RecordId, credit: bool, amount: u64) -> Result<()> {
    require!(amount > 0, EscrowError::BadAmount);
    let campaign_key = ctx.accounts.campaign.key();
    let campaign = &mut ctx.accounts.campaign;
    if credit {
        campaign.adjustment_credits += amount;
        campaign.available += amount;
        ctx.accounts.config.total_held += amount;
    } else {
        require!(campaign.available >= amount, EscrowError::InsufficientAvailable);
        campaign.adjustment_debits += amount;
        campaign.available -= amount;
        ctx.accounts.config.total_held -= amount;
    }
    campaign.check_identity()?;
    ctx.accounts.applied.campaign = campaign_key;
    ctx.accounts.applied.amount = amount;
    emit!(AdjustmentApplied { campaign_id: campaign.id, adjustment_id, credit, amount });

    let accounts = &ctx.accounts;
    let move_supply = if credit { mint_to_vault } else { burn_from_vault };
    move_supply(&accounts.config, &accounts.mint, &accounts.vault, &accounts.token_program, amount)
}
