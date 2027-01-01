//! Refunds are never blocked by a pause or a frozen campaign. Donors hold no wallet, so a refund burns the mirrored rVND.
use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::*;
use crate::error::EscrowError;
use crate::event::{RefundRecorded, RefundReservationReleased, RefundReserved};
use crate::state::{Campaign, Config, Contribution, RecordId, Refund, RefundStatus};
use crate::token_supply::burn_from_vault;

#[derive(Accounts)]
#[instruction(refund_id: RecordId)]
pub struct ReserveRefund<'info> {
    #[account(mut)]
    pub operator: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = operator @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut, has_one = campaign @ EscrowError::WrongCampaign)]
    pub contribution: Box<Account<'info, Contribution>>,
    #[account(init, payer = operator, space = 8 + Refund::INIT_SPACE, seeds = [REFUND_SEED, campaign.key().as_ref(), &refund_id], bump)]
    pub refund: Box<Account<'info, Refund>>,
    pub system_program: Program<'info, System>,
}

pub(crate) fn reserve_refund(ctx: Context<ReserveRefund>, refund_id: RecordId, amount: u64) -> Result<()> {
    require!(amount > 0, EscrowError::BadAmount);
    let campaign_key = ctx.accounts.campaign.key();
    let contribution_key = ctx.accounts.contribution.key();
    let contribution = &mut ctx.accounts.contribution;
    require!(amount <= contribution.refundable(), EscrowError::ExceedsRefundable);
    let campaign = &mut ctx.accounts.campaign;
    require!(campaign.available >= amount, EscrowError::InsufficientAvailable);
    contribution.refund_reserved += amount;
    campaign.available -= amount;
    campaign.refund_reserved += amount;
    campaign.check_identity()?;

    let refund = &mut ctx.accounts.refund;
    refund.campaign = campaign_key;
    refund.contribution = contribution_key;
    refund.refund_id = refund_id;
    refund.amount = amount;
    refund.status = RefundStatus::Reserved;
    emit!(RefundReserved { campaign_id: campaign.id, donation_id: contribution.donation_id, refund_id, amount });
    Ok(())
}

#[derive(Accounts)]
pub struct ReleaseRefundReservation<'info> {
    pub operator: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = operator @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut)]
    pub contribution: Box<Account<'info, Contribution>>,
    #[account(mut, has_one = campaign @ EscrowError::WrongCampaign, has_one = contribution @ EscrowError::WrongCampaign)]
    pub refund: Box<Account<'info, Refund>>,
}

pub(crate) fn release_refund_reservation(ctx: Context<ReleaseRefundReservation>) -> Result<()> {
    let refund = &mut ctx.accounts.refund;
    require!(refund.status == RefundStatus::Reserved, EscrowError::InvalidRecordStatus);
    refund.status = RefundStatus::Cancelled;
    let amount = refund.amount;
    let contribution = &mut ctx.accounts.contribution;
    contribution.refund_reserved -= amount;
    let campaign = &mut ctx.accounts.campaign;
    campaign.refund_reserved -= amount;
    campaign.available += amount;
    campaign.check_identity()?;
    emit!(RefundReservationReleased { campaign_id: campaign.id, donation_id: contribution.donation_id, refund_id: refund.refund_id, amount });
    Ok(())
}

#[derive(Accounts)]
pub struct RecordRefund<'info> {
    pub approver: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = mint, has_one = approver @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut)]
    pub contribution: Box<Account<'info, Contribution>>,
    #[account(mut, has_one = campaign @ EscrowError::WrongCampaign, has_one = contribution @ EscrowError::WrongCampaign)]
    pub refund: Box<Account<'info, Refund>>,
    #[account(mut)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(mut, seeds = [VAULT_SEED], bump = config.vault_bump)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
}

pub(crate) fn record_refund(ctx: Context<RecordRefund>) -> Result<()> {
    let refund = &mut ctx.accounts.refund;
    require!(refund.status == RefundStatus::Reserved, EscrowError::InvalidRecordStatus);
    refund.status = RefundStatus::Recorded;
    let amount = refund.amount;
    let contribution = &mut ctx.accounts.contribution;
    contribution.refund_reserved -= amount;
    contribution.refunded += amount;
    let campaign = &mut ctx.accounts.campaign;
    campaign.refund_reserved -= amount;
    campaign.refunded += amount;
    campaign.check_identity()?;
    ctx.accounts.config.total_held -= amount;
    emit!(RefundRecorded { campaign_id: campaign.id, donation_id: contribution.donation_id, refund_id: refund.refund_id, amount });

    let accounts = &ctx.accounts;
    burn_from_vault(&accounts.config, &accounts.mint, &accounts.vault, &accounts.token_program, amount)
}
