use anchor_lang::prelude::*;
use anchor_lang::solana_program::program_option::COption;
use anchor_spl::token_2022::spl_token_2022::extension::{BaseStateWithExtensions, ExtensionType, StateWithExtensions};
use anchor_spl::token_2022::{spl_token_2022, Token2022};
use anchor_spl::token_interface::{Mint, TokenAccount};

use crate::constants::*;
use crate::error::EscrowError;
use crate::event::{PauseChanged, RolesChanged};
use crate::program::CampaignEscrow;
use crate::state::{Config, ReserveAttestation};

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy)]
pub struct InitializeArgs {
    pub operator: Pubkey,
    pub approver: Pubkey,
    pub guardian: Pubkey,
    pub co_signer: Pubkey,
    pub min_release_delay: i64,
}

/// Only the program's upgrade authority can initialize, so nobody can claim a fresh deployment first.
#[derive(Accounts)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Config::INIT_SPACE, seeds = [CONFIG_SEED], bump)]
    pub config: Box<Account<'info, Config>>,
    pub mint: Box<InterfaceAccount<'info, Mint>>,
    #[account(init, payer = admin, seeds = [VAULT_SEED], bump, token::mint = mint, token::authority = config, token::token_program = token_program)]
    pub vault: Box<InterfaceAccount<'info, TokenAccount>>,
    #[account(constraint = program.programdata_address()? == Some(program_data.key()) @ EscrowError::NotAuthorized)]
    pub program: Program<'info, CampaignEscrow>,
    #[account(constraint = program_data.upgrade_authority_address == Some(admin.key()) @ EscrowError::NotAuthorized)]
    pub program_data: Account<'info, ProgramData>,
    pub token_program: Program<'info, Token2022>,
    pub system_program: Program<'info, System>,
}

pub(crate) fn initialize(ctx: Context<Initialize>, args: InitializeArgs) -> Result<()> {
    require!((0..=MAX_RELEASE_DELAY).contains(&args.min_release_delay), EscrowError::BadTerms);
    let mint = &ctx.accounts.mint;
    require!(
        mint.decimals == TOKEN_DECIMALS
            && mint.supply == 0
            && mint.freeze_authority == COption::None
            && mint.mint_authority == COption::Some(ctx.accounts.config.key()),
        EscrowError::BadMint
    );
    check_extensions(&mint.to_account_info())?;

    let config = &mut ctx.accounts.config;
    config.admin = ctx.accounts.admin.key();
    config.operator = args.operator;
    config.approver = args.approver;
    config.guardian = args.guardian;
    config.co_signer = args.co_signer;
    config.mint = ctx.accounts.mint.key();
    config.min_release_delay = args.min_release_delay;
    config.reserves = ReserveAttestation::default();
    config.bump = ctx.bumps.config;
    config.vault_bump = ctx.bumps.vault;
    config.check_roles()?;
    emit_roles(config);
    Ok(())
}

/// Name and symbol are fine. Any other extension (permanent delegate, transfer hook, fees) could move or block escrowed rVND.
fn check_extensions(mint: &AccountInfo) -> Result<()> {
    let data = mint.try_borrow_data()?;
    let state = StateWithExtensions::<spl_token_2022::state::Mint>::unpack(&data)?;
    let harmless = [ExtensionType::MetadataPointer, ExtensionType::TokenMetadata];
    require!(state.get_extension_types()?.iter().all(|extension| harmless.contains(extension)), EscrowError::BadMint);
    Ok(())
}

#[derive(Accounts)]
pub struct Administer<'info> {
    pub admin: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = admin @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
}

/// A pause stops contributions, reservations and releases, never refunds or cancellations.
pub(crate) fn set_paused(ctx: Context<Administer>, paused: bool) -> Result<()> {
    ctx.accounts.config.paused = paused;
    emit!(PauseChanged { paused });
    Ok(())
}

/// The platform rotates its own keys only. It can never appoint the guardian or the co-signer.
pub(crate) fn set_platform_signers(ctx: Context<Administer>, operator: Pubkey, approver: Pubkey) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.operator = operator;
    config.approver = approver;
    config.check_roles()?;
    emit_roles(config);
    Ok(())
}

/// The successor signs too, so a role can never be handed to a wallet nobody controls.
#[derive(Accounts)]
pub struct HandOverGuardian<'info> {
    pub guardian: Signer<'info>,
    pub successor: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = guardian @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
}

pub(crate) fn hand_over_guardian(ctx: Context<HandOverGuardian>) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.guardian = ctx.accounts.successor.key();
    config.check_roles()?;
    emit_roles(config);
    Ok(())
}

#[derive(Accounts)]
pub struct HandOverCoSigner<'info> {
    pub co_signer: Signer<'info>,
    pub successor: Signer<'info>,
    #[account(mut, seeds = [CONFIG_SEED], bump = config.bump, has_one = co_signer @ EscrowError::NotAuthorized)]
    pub config: Box<Account<'info, Config>>,
}

pub(crate) fn hand_over_co_signer(ctx: Context<HandOverCoSigner>) -> Result<()> {
    let config = &mut ctx.accounts.config;
    config.co_signer = ctx.accounts.successor.key();
    config.check_roles()?;
    emit_roles(config);
    Ok(())
}

fn emit_roles(config: &Config) {
    emit!(RolesChanged {
        admin: config.admin,
        operator: config.operator,
        approver: config.approver,
        guardian: config.guardian,
        co_signer: config.co_signer,
    });
}
