use anchor_lang::prelude::*;
use solana_sha256_hasher::hashv;

use crate::constants::*;
use crate::error::EscrowError;
use crate::event::{DonorDisputeClosed, DonorDisputeOpened};
use crate::state::{Campaign, Config, Contribution, DonorDispute, RecordId};

const LEAF_PREFIX: &[u8] = &[0];
const NODE_PREFIX: &[u8] = &[1];

#[derive(Accounts)]
#[instruction(milestone_id: RecordId)]
pub struct OpenDonorDispute<'info> {
    /// Only pays the fee. The donor's proof is what authorises the dispute, so anyone may submit it.
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(has_one = campaign @ EscrowError::WrongCampaign)]
    pub contribution: Box<Account<'info, Contribution>>,
    #[account(init, payer = payer, space = 8 + DonorDispute::INIT_SPACE,
        seeds = [DONOR_DISPUTE_SEED, campaign.key().as_ref(), &contribution.donation_id, &milestone_id], bump)]
    pub donor_dispute: Box<Account<'info, DonorDispute>>,
    pub system_program: Program<'info, System>,
}

/// The donor's browser picks a root secret `s` and derives, per milestone, `secret = sha256(s ++ id)` and
/// `leaf = sha256(0 ++ id ++ sha256(secret))`. Revealing one milestone's secret says nothing about the others.
/// One dispute per donation and milestone, so a donor cannot block the same milestone twice.
pub(crate) fn open_donor_dispute(
    ctx: Context<OpenDonorDispute>,
    milestone_id: RecordId,
    milestone_secret: [u8; 32],
    leaf_index: u8,
    proof: Vec<[u8; 32]>,
) -> Result<()> {
    let contribution = &ctx.accounts.contribution;
    require!(contribution.dispute_root != [0; 32] && proof.len() <= MAX_PROOF_LENGTH, EscrowError::BadDisputeProof);
    let commitment = hashv(&[&milestone_secret]).to_bytes();
    let mut node = hashv(&[LEAF_PREFIX, &milestone_id, &commitment]).to_bytes();
    let mut index = leaf_index;
    for sibling in &proof {
        node = if index & 1 == 0 { hashv(&[NODE_PREFIX, &node, sibling]) } else { hashv(&[NODE_PREFIX, sibling, &node]) }.to_bytes();
        index >>= 1;
    }
    require!(index == 0 && node == contribution.dispute_root, EscrowError::BadDisputeProof);
    require!(contribution.amount > contribution.refunded, EscrowError::InvalidRecordStatus);

    let campaign_key = ctx.accounts.campaign.key();
    let donation_id = contribution.donation_id;
    let campaign = &mut ctx.accounts.campaign;
    campaign.milestone_mut(&milestone_id)?.open_donor_disputes += 1;
    let now = Clock::get()?.unix_timestamp;
    let dispute = &mut ctx.accounts.donor_dispute;
    dispute.campaign = campaign_key;
    dispute.donation_id = donation_id;
    dispute.milestone_id = milestone_id;
    dispute.open = true;
    dispute.opened_at = now;
    dispute.expires_at = now + DONOR_DISPUTE_MAX;
    emit!(DonorDisputeOpened { campaign_id: campaign.id, milestone_id, donation_id, expires_at: dispute.expires_at });
    Ok(())
}

#[derive(Accounts)]
pub struct CloseDonorDispute<'info> {
    pub closer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut, has_one = campaign @ EscrowError::WrongCampaign)]
    pub donor_dispute: Box<Account<'info, DonorDispute>>,
}

/// The guardian may close a donor dispute at any time; anyone may once it has expired. The platform has no special right.
pub(crate) fn close_donor_dispute(ctx: Context<CloseDonorDispute>) -> Result<()> {
    let closed_by = ctx.accounts.closer.key();
    let dispute = &mut ctx.accounts.donor_dispute;
    require!(dispute.open, EscrowError::InvalidRecordStatus);
    let expired = Clock::get()?.unix_timestamp >= dispute.expires_at;
    require!(expired || closed_by == ctx.accounts.config.guardian, EscrowError::NotExpired);
    dispute.open = false;
    let campaign = &mut ctx.accounts.campaign;
    campaign.milestone_mut(&dispute.milestone_id)?.open_donor_disputes -= 1;
    emit!(DonorDisputeClosed {
        campaign_id: campaign.id,
        milestone_id: dispute.milestone_id,
        donation_id: dispute.donation_id,
        closed_by,
        expired,
    });
    Ok(())
}
