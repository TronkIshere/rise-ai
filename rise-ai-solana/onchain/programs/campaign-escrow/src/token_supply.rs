//! rVND exists only as a mirror of the escrow: a confirmed contribution mints it into the vault, a refund burns it there.
use anchor_lang::prelude::*;
use anchor_spl::token_interface::{self, Mint, TokenAccount, TokenInterface};

use crate::constants::CONFIG_SEED;
use crate::state::Config;

pub(crate) fn mint_to_vault<'info>(
    config: &Account<'info, Config>,
    mint: &InterfaceAccount<'info, Mint>,
    vault: &InterfaceAccount<'info, TokenAccount>,
    token_program: &Interface<'info, TokenInterface>,
    amount: u64,
) -> Result<()> {
    token_interface::mint_to(
        CpiContext::new_with_signer(
            token_program.key(),
            token_interface::MintTo { mint: mint.to_account_info(), to: vault.to_account_info(), authority: config.to_account_info() },
            &[&[CONFIG_SEED, &[config.bump]]],
        ),
        amount,
    )
}

pub(crate) fn burn_from_vault<'info>(
    config: &Account<'info, Config>,
    mint: &InterfaceAccount<'info, Mint>,
    vault: &InterfaceAccount<'info, TokenAccount>,
    token_program: &Interface<'info, TokenInterface>,
    amount: u64,
) -> Result<()> {
    token_interface::burn(
        CpiContext::new_with_signer(
            token_program.key(),
            token_interface::Burn { mint: mint.to_account_info(), from: vault.to_account_info(), authority: config.to_account_info() },
            &[&[CONFIG_SEED, &[config.bump]]],
        ),
        amount,
    )
}
