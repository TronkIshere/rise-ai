//! Reserve, co-sign (independent), queue (approver), public objection window, execute, payout, receipt.
use anchor_lang::prelude::*;
use anchor_spl::associated_token::AssociatedToken;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface};

use crate::constants::*;
use crate::error::EscrowError;
use crate::event::*;
use crate::state::{Campaign, Config, RecordId, Reservation, ReservationStatus};

#[derive(Accounts)]
#[instruction(milestone_id: RecordId, request_id: RecordId)]
pub struct ReserveFunds<'info> {
    #[account(mut)]
    pub operator: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = operator @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(init, payer = operator, space = 8 + Reservation::INIT_SPACE, seeds = [RESERVATION_SEED, campaign.key().as_ref(), &request_id], bump)]
    pub reservation: Box<Account<'info, Reservation>>,
    pub system_program: Program<'info, System>,
}

pub(crate) fn reserve_funds(ctx: Context<ReserveFunds>, milestone_id: RecordId, request_id: RecordId, amount: u64) -> Result<()> {
    ctx.accounts.config.require_running()?;
    require!(amount > 0, EscrowError::BadAmount);
    let campaign_key = ctx.accounts.campaign.key();
    let campaign = &mut ctx.accounts.campaign;
    campaign.require_active()?;
    require!(campaign.available >= amount, EscrowError::InsufficientAvailable);
    let milestone = campaign.milestone_mut(&milestone_id)?;
    require!(amount <= milestone.planned - milestone.reserved - milestone.released, EscrowError::ExceedsPlanned);
    milestone.reserved += amount;
    campaign.available -= amount;
    campaign.reserved += amount;
    campaign.check_identity()?;

    let reservation = &mut ctx.accounts.reservation;
    reservation.campaign = campaign_key;
    reservation.request_id = request_id;
    reservation.milestone_id = milestone_id;
    reservation.status = ReservationStatus::Reserved;
    reservation.amount = amount;
    reservation.reserved_by = ctx.accounts.operator.key();
    emit!(FundsReserved { campaign_id: campaign.id, milestone_id, request_id, amount });
    Ok(())
}

#[derive(Accounts)]
pub struct OperateReservation<'info> {
    pub operator: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = operator @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut, has_one = campaign @ EscrowError::WrongCampaign)]
    pub reservation: Box<Account<'info, Reservation>>,
}

/// Also cancels a queued release, which is how an upheld dispute stops it during the window.
pub(crate) fn cancel_reservation(ctx: Context<OperateReservation>) -> Result<()> {
    let reservation = &mut ctx.accounts.reservation;
    require!(matches!(reservation.status, ReservationStatus::Reserved | ReservationStatus::Queued), EscrowError::InvalidRecordStatus);
    reservation.status = ReservationStatus::Cancelled;
    let amount = reservation.amount;
    let campaign = &mut ctx.accounts.campaign;
    campaign.milestone_mut(&reservation.milestone_id)?.reserved -= amount;
    campaign.reserved -= amount;
    campaign.available += amount;
    campaign.check_identity()?;
    emit!(ReservationCancelled { campaign_id: campaign.id, milestone_id: reservation.milestone_id, request_id: reservation.request_id, amount });
    Ok(())
}

/// Identifies the off-chain bank transfer that paid out a release.
pub(crate) fn record_payout(ctx: Context<OperateReservation>, bank_reference_hash: [u8; 32]) -> Result<()> {
    require!(bank_reference_hash != [0; 32], EscrowError::ZeroHash);
    let reservation = &mut ctx.accounts.reservation;
    require!(reservation.status == ReservationStatus::Released, EscrowError::InvalidRecordStatus);
    require!(reservation.payout_recorded_at == 0, EscrowError::AlreadyRecorded);
    reservation.bank_reference_hash = bank_reference_hash;
    reservation.payout_recorded_at = Clock::get()?.unix_timestamp;
    emit!(PayoutRecorded { campaign_id: ctx.accounts.campaign.id, request_id: reservation.request_id, bank_reference_hash });
    Ok(())
}

#[derive(Accounts)]
pub struct CoSignRelease<'info> {
    pub co_signer: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = co_signer @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut, constraint = reservation.campaign == campaign.key() @ EscrowError::WrongCampaign)]
    pub reservation: Box<Account<'info, Reservation>>,
}

/// The independent co-signer consents to one request. Without it nothing is released; the platform can still cancel the request.
pub(crate) fn co_sign_release(ctx: Context<CoSignRelease>) -> Result<()> {
    let co_signer = ctx.accounts.co_signer.key();
    let reservation = &mut ctx.accounts.reservation;
    require!(reservation.status == ReservationStatus::Reserved, EscrowError::InvalidRecordStatus);
    require!(reservation.co_signed_at == 0, EscrowError::AlreadyRecorded);
    reservation.co_signer = co_signer;
    reservation.co_signed_at = Clock::get()?.unix_timestamp;
    emit!(ReleaseCoSigned {
        campaign_id: ctx.accounts.campaign.id,
        milestone_id: reservation.milestone_id,
        request_id: reservation.request_id,
        co_signer,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct QueueRelease<'info> {
    pub approver: Signer<'info>,
    #[account(seeds = [CONFIG_SEED], bump = config.bump, has_one = approver @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut, has_one = campaign @ EscrowError::WrongCampaign)]
    pub reservation: Box<Account<'info, Reservation>>,
}

/// Starts the public objection window.
pub(crate) fn queue_release(ctx: Context<QueueRelease>) -> Result<()> {
    ctx.accounts.config.require_running()?;
    let campaign = &mut ctx.accounts.campaign;
    campaign.require_active()?;
    let reservation = &mut ctx.accounts.reservation;
    require!(reservation.status == ReservationStatus::Reserved, EscrowError::InvalidRecordStatus);
    require!(reservation.reserved_by != ctx.accounts.approver.key(), EscrowError::SameActor);
    require!(reservation.co_signed_at != 0, EscrowError::NotCoSigned);
    let milestone = campaign.milestone_mut(&reservation.milestone_id)?;
    require!(milestone.accepted_evidence > 0, EscrowError::MissingAcceptedEvidence);
    milestone.require_unblocked()?;

    reservation.status = ReservationStatus::Queued;
    reservation.release_at = Clock::get()?.unix_timestamp + campaign.release_delay;
    emit!(ReleaseQueued {
        campaign_id: campaign.id,
        milestone_id: reservation.milestone_id,
        request_id: reservation.request_id,
        amount: reservation.amount,
        release_at: reservation.release_at,
    });
    Ok(())
}

#[derive(Accounts)]
pub struct ExecuteRelease<'info> {
    /// Only pays the fee: anyone may execute, and the funds can only reach the campaign's fixed beneficiary.
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = mint)]
    pub config: Box<Account<'info, Config>>,
    #[account(mut, has_one = beneficiary @ EscrowError::NotBeneficiary)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut, has_one = campaign @ EscrowError::WrongCampaign)]
    pub reservation: Box<Account<'info, Reservation>>,
    /// CHECK: pinned by `has_one` to the beneficiary fixed when the campaign opened.
    pub beneficiary: UncheckedAccount<'info>,
    #[account(init_if_needed, payer = payer, associated_token::mint = mint, associated_token::authority = beneficiary,
        associated_token::token_program = token_program)]
    pub beneficiary_tokens: Box<InterfaceAccount<'info, TokenAccount>>,
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(mut, seeds = [VAULT_SEED], bump = config.vault_bump)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    pub token_program: Interface<'info, TokenInterface>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
}

pub(crate) fn execute_release(ctx: Context<ExecuteRelease>) -> Result<()> {
    ctx.accounts.config.require_running()?;
    let campaign = &mut ctx.accounts.campaign;
    campaign.require_active()?;
    let reservation = &mut ctx.accounts.reservation;
    require!(reservation.status == ReservationStatus::Queued, EscrowError::InvalidRecordStatus);
    require!(Clock::get()?.unix_timestamp >= reservation.release_at, EscrowError::ReleaseNotDue);
    let amount = reservation.amount;
    let milestone = campaign.milestone_mut(&reservation.milestone_id)?;
    milestone.require_unblocked()?;
    milestone.reserved -= amount;
    milestone.released += amount;
    campaign.reserved -= amount;
    campaign.disbursed += amount;
    campaign.check_identity()?;
    reservation.status = ReservationStatus::Released;
    ctx.accounts.config.total_held -= amount;
    emit!(FundsReleased {
        campaign_id: campaign.id,
        milestone_id: reservation.milestone_id,
        request_id: reservation.request_id,
        amount,
        beneficiary: campaign.beneficiary,
    });

    let accounts = &ctx.accounts;
    token_interface::transfer_checked(
        CpiContext::new_with_signer(
            accounts.token_program.key(),
            token_interface::TransferChecked {
                from: accounts.vault.to_account_info(),
                mint: accounts.mint.to_account_info(),
                to: accounts.beneficiary_tokens.to_account_info(),
                authority: accounts.config.to_account_info(),
            },
            &[&[CONFIG_SEED, &[accounts.config.bump]]],
        ),
        amount,
        accounts.mint.decimals,
    )
}

#[derive(Accounts)]
pub struct ConfirmReceipt<'info> {
    pub beneficiary: Signer<'info>,
    #[account(has_one = beneficiary @ EscrowError::NotBeneficiary)]
    pub campaign: Box<Account<'info, Campaign>>,
    #[account(mut, has_one = campaign @ EscrowError::WrongCampaign)]
    pub reservation: Box<Account<'info, Reservation>>,
}

/// Only the beneficiary's own wallet can say that the bank transfer arrived.
pub(crate) fn confirm_receipt(ctx: Context<ConfirmReceipt>) -> Result<()> {
    let reservation = &mut ctx.accounts.reservation;
    require!(reservation.payout_recorded_at != 0, EscrowError::InvalidRecordStatus);
    require!(reservation.receipt_confirmed_at == 0, EscrowError::AlreadyRecorded);
    reservation.receipt_confirmed_at = Clock::get()?.unix_timestamp;
    emit!(ReceiptConfirmed {
        campaign_id: ctx.accounts.campaign.id,
        request_id: reservation.request_id,
        beneficiary: ctx.accounts.beneficiary.key(),
    });
    Ok(())
}
