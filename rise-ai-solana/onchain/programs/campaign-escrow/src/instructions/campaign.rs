use anchor_lang::prelude::*;

use crate::constants::*;
use crate::error::EscrowError;
use crate::event::{CampaignOpened, EscrowStatusChanged};
use crate::state::{Campaign, Config, EscrowStatus, Milestone, RecordId};

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy)]
pub struct MilestonePlan {
    pub id: RecordId,
    pub planned: u64,
}

#[derive(Accounts)]
#[instruction(campaign_id: RecordId, beneficiary: Pubkey, target: u64, release_delay: i64, milestones: Vec<MilestonePlan>)]
pub struct OpenCampaign<'info> {
    #[account(mut)]
    pub operator: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = operator @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(init, payer = operator, space = Campaign::space(milestones.len()), seeds = [CAMPAIGN_SEED, &campaign_id], bump)]
    pub campaign: Box<Account<'info, Campaign>>,
    pub system_program: Program<'info, System>,
}

/// Opens the escrow when a campaign is published. Milestone budgets are final by then, and the beneficiary is fixed.
pub(crate) fn open_campaign(
    ctx: Context<OpenCampaign>,
    campaign_id: RecordId,
    beneficiary: Pubkey,
    target: u64,
    release_delay: i64,
    milestones: Vec<MilestonePlan>,
) -> Result<()> {
    let config = &ctx.accounts.config;
    require!(beneficiary != Pubkey::default() && beneficiary != config.key(), EscrowError::BadTerms);
    require!((config.min_release_delay..=MAX_RELEASE_DELAY).contains(&release_delay), EscrowError::BadTerms);
    require!((1..=MAX_MILESTONES).contains(&milestones.len()), EscrowError::BadTerms);
    let mut total: u64 = 0;
    for (index, milestone) in milestones.iter().enumerate() {
        require!(milestone.planned > 0 && milestones[..index].iter().all(|other| other.id != milestone.id), EscrowError::BadTerms);
        total = total.checked_add(milestone.planned).ok_or(EscrowError::BadTerms)?;
    }
    require!(total == target, EscrowError::BadTerms);

    let campaign = &mut ctx.accounts.campaign;
    campaign.id = campaign_id;
    campaign.status = EscrowStatus::Active;
    campaign.beneficiary = beneficiary;
    campaign.release_delay = release_delay;
    campaign.bump = ctx.bumps.campaign;
    campaign.milestones = milestones
        .iter()
        .map(|plan| Milestone {
            id: plan.id,
            planned: plan.planned,
            reserved: 0,
            released: 0,
            open_disputes: 0,
            open_donor_disputes: 0,
            open_holds: 0,
            accepted_evidence: 0,
        })
        .collect();
    emit!(CampaignOpened { campaign_id, beneficiary, target, release_delay, milestone_count: milestones.len() as u8 });
    Ok(())
}

#[derive(Accounts)]
pub struct ChangeCampaignStatus<'info> {
    pub operator: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = operator @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
}

/// Active and Frozen alternate; Settlement is final and needs every disbursement reservation closed.
pub(crate) fn change_campaign_status(ctx: Context<ChangeCampaignStatus>, next: EscrowStatus) -> Result<()> {
    let campaign = &mut ctx.accounts.campaign;
    let previous = campaign.status;
    require!(previous != EscrowStatus::Settlement && previous != next, EscrowError::InvalidEscrowStatus);
    require!(next != EscrowStatus::Settlement || campaign.reserved == 0, EscrowError::OutstandingReservations);
    campaign.status = next;
    emit!(EscrowStatusChanged { campaign_id: campaign.id, previous, current: next });
    Ok(())
}
