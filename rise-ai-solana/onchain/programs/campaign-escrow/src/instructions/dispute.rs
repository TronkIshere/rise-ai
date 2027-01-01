use anchor_lang::prelude::*;

use crate::constants::*;
use crate::error::EscrowError;
use crate::event::{DisputeClosed, DisputeOpened};
use crate::state::{Campaign, Config, Dispute, RecordId};

#[derive(Accounts)]
#[instruction(milestone_id: RecordId, dispute_id: RecordId)]
pub struct OpenDispute<'info> {
    #[account(mut)]
    pub operator: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = operator @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(init, payer = operator, space = 8 + Dispute::INIT_SPACE, seeds = [DISPUTE_SEED, campaign.key().as_ref(), &dispute_id], bump)]
    pub dispute: Box<Account<'info, Dispute>>,
    pub system_program: Program<'info, System>,
}

/// A dispute filed on the website. It stops the milestone's releases until the platform closes it.
pub(crate) fn open_dispute(ctx: Context<OpenDispute>, milestone_id: RecordId, dispute_id: RecordId) -> Result<()> {
    let campaign_key = ctx.accounts.campaign.key();
    let campaign = &mut ctx.accounts.campaign;
    campaign.milestone_mut(&milestone_id)?.open_disputes += 1;
    let dispute = &mut ctx.accounts.dispute;
    dispute.campaign = campaign_key;
    dispute.dispute_id = dispute_id;
    dispute.milestone_id = milestone_id;
    dispute.open = true;
    emit!(DisputeOpened { campaign_id: campaign.id, milestone_id, dispute_id });
    Ok(())
}

#[derive(Accounts)]
pub struct CloseDispute<'info> {
    pub operator: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = operator @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut, has_one = campaign @ EscrowError::WrongCampaign)]
    pub dispute: Box<Account<'info, Dispute>>,
}

pub(crate) fn close_dispute(ctx: Context<CloseDispute>) -> Result<()> {
    let dispute = &mut ctx.accounts.dispute;
    require!(dispute.open, EscrowError::InvalidRecordStatus);
    dispute.open = false;
    let campaign = &mut ctx.accounts.campaign;
    campaign.milestone_mut(&dispute.milestone_id)?.open_disputes -= 1;
    emit!(DisputeClosed { campaign_id: campaign.id, milestone_id: dispute.milestone_id, dispute_id: dispute.dispute_id });
    Ok(())
}
