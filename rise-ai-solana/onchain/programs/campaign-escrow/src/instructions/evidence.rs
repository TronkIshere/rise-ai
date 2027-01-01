use anchor_lang::prelude::*;

use crate::constants::*;
use crate::error::EscrowError;
use crate::event::{EvidenceAnchored, EvidenceDecided};
use crate::state::{Campaign, Config, Evidence, EvidenceHash, EvidenceStatus, RecordId};

#[derive(Accounts)]
#[instruction(milestone_id: RecordId, evidence_id: RecordId, content_hash: [u8; 32])]
pub struct AnchorEvidence<'info> {
    #[account(mut)]
    pub operator: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = operator @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(init, payer = operator, space = 8 + Evidence::INIT_SPACE, seeds = [EVIDENCE_SEED, campaign.key().as_ref(), &evidence_id], bump)]
    pub evidence: Box<Account<'info, Evidence>>,
    #[account(init_if_needed, payer = operator, space = 8 + EvidenceHash::INIT_SPACE, seeds = [EVIDENCE_HASH_SEED, &content_hash], bump)]
    pub evidence_hash: Box<Account<'info, EvidenceHash>>,
    pub system_program: Program<'info, System>,
}

/// Proves when a hash was recorded, not that the spending was legitimate.
pub(crate) fn anchor_evidence(ctx: Context<AnchorEvidence>, milestone_id: RecordId, evidence_id: RecordId, content_hash: [u8; 32]) -> Result<()> {
    require!(content_hash != [0; 32], EscrowError::ZeroHash);
    let campaign_key = ctx.accounts.campaign.key();
    ctx.accounts.campaign.milestone_mut(&milestone_id)?;

    let first = &mut ctx.accounts.evidence_hash;
    if !first.recorded {
        first.recorded = true;
        first.first_evidence_id = evidence_id;
    }
    let evidence = &mut ctx.accounts.evidence;
    evidence.campaign = campaign_key;
    evidence.evidence_id = evidence_id;
    evidence.milestone_id = milestone_id;
    evidence.status = EvidenceStatus::Submitted;
    evidence.content_hash = content_hash;
    evidence.anchored_at = Clock::get()?.unix_timestamp;
    emit!(EvidenceAnchored {
        campaign_id: ctx.accounts.campaign.id,
        milestone_id,
        evidence_id,
        content_hash,
        first_evidence_id: first.first_evidence_id,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct DecideEvidence<'info> {
    pub operator: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = operator @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut, has_one = campaign @ EscrowError::WrongCampaign)]
    pub evidence: Box<Account<'info, Evidence>>,
}

pub(crate) fn decide_evidence(ctx: Context<DecideEvidence>, accepted: bool) -> Result<()> {
    let evidence = &mut ctx.accounts.evidence;
    require!(evidence.status == EvidenceStatus::Submitted, EscrowError::InvalidRecordStatus);
    evidence.status = if accepted { EvidenceStatus::Accepted } else { EvidenceStatus::Rejected };
    let campaign = &mut ctx.accounts.campaign;
    if accepted {
        campaign.milestone_mut(&evidence.milestone_id)?.accepted_evidence += 1;
    }
    emit!(EvidenceDecided { campaign_id: campaign.id, milestone_id: evidence.milestone_id, evidence_id: evidence.evidence_id, accepted });
    Ok(())
}
