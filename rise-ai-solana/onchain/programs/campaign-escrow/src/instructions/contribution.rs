use anchor_lang::prelude::*;
use anchor_spl::token_interface::{Mint, TokenAccount, TokenInterface};

use crate::constants::*;
use crate::error::EscrowError;
use crate::event::ContributionConfirmed;
use crate::state::{Campaign, Config, Contribution, RecordId};
use crate::token_supply::mint_to_vault;

#[derive(Accounts)]
#[instruction(donation_id: RecordId)]
pub struct RecordContribution<'info> {
    #[account(mut)]
    pub operator: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = mint, has_one = operator @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(init, payer = operator, space = 8 + Contribution::INIT_SPACE,
        seeds = [CONTRIBUTION_SEED, campaign.key().as_ref(), &donation_id], bump)]
    pub contribution: Box<Account<'info, Contribution>>,
    #[account(mut)]
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(mut, seeds = [VAULT_SEED], bump = config.vault_bump)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
    pub system_program: Program<'info, System>,
}

/// Written when an admin confirms a donation, never when it is created.
pub(crate) fn record_contribution(ctx: Context<RecordContribution>, donation_id: RecordId, amount: u64, dispute_root: [u8; 32]) -> Result<()> {
    ctx.accounts.config.require_running()?;
    require!(amount > 0, EscrowError::BadAmount);
    let campaign_key = ctx.accounts.campaign.key();
    let campaign = &mut ctx.accounts.campaign;
    campaign.require_active()?;
    campaign.confirmed += amount;
    campaign.available += amount;
    campaign.check_identity()?;
    ctx.accounts.config.total_held += amount;

    let contribution = &mut ctx.accounts.contribution;
    contribution.campaign = campaign_key;
    contribution.donation_id = donation_id;
    contribution.amount = amount;
    contribution.dispute_root = dispute_root;
    emit!(ContributionConfirmed { campaign_id: campaign.id, donation_id, amount, dispute_root });

    let accounts = &ctx.accounts;
    mint_to_vault(&accounts.config, &accounts.mint, &accounts.vault, &accounts.token_program, amount)
}
