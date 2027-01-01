mod common;

use anchor_lang::prelude::Pubkey;
use campaign_escrow::error::EscrowError;
use campaign_escrow::state::Config;
use campaign_escrow::{accounts, instruction, HistoryKind};
use common::*;
use solana_signer::Signer;

#[test]
fn only_the_upgrade_authority_initializes_once() {
    let mut cluster = Cluster::deployed();
    let (stranger, admin, co_signer) = (cluster.stranger.insecure_clone(), cluster.admin.insecure_clone(), cluster.co_signer.pubkey());
    assert_eq!(cluster.initialize(&stranger, co_signer), refused(EscrowError::NotAuthorized));
    assert_eq!(cluster.initialize(&admin, co_signer), Ok(()));
    assert!(cluster.initialize(&admin, co_signer).is_err());
}

#[test]
fn the_platform_the_guardian_and_the_co_signer_are_separate_wallets() {
    let mut cluster = Cluster::deployed();
    let admin = cluster.admin.insecure_clone();
    for conflict in [cluster.admin.pubkey(), cluster.operator.pubkey(), cluster.approver.pubkey(), cluster.guardian.pubkey(), Pubkey::default()] {
        assert_eq!(cluster.initialize(&admin, conflict), refused(EscrowError::RoleConflict));
    }
}

#[test]
fn a_mint_somebody_else_controls_is_refused() {
    let mut cluster = Cluster::deployed();
    let (admin, co_signer) = (cluster.admin.insecure_clone(), cluster.co_signer.pubkey());
    cluster.replace_mint(admin.pubkey(), None);
    assert_eq!(cluster.initialize(&admin, co_signer), refused(EscrowError::BadMint));
    cluster.replace_mint(config(), Some(admin.pubkey()));
    assert_eq!(cluster.initialize(&admin, co_signer), refused(EscrowError::BadMint));
}

#[test]
fn the_platform_rotates_its_own_signers_but_never_an_independent_role() {
    let mut cluster = Cluster::initialized();
    let admin = cluster.admin.insecure_clone();
    let (operator, approver, guardian) = (cluster.operator.pubkey(), cluster.approver.pubkey(), cluster.guardian.pubkey());
    let administer = || accounts::Administer { admin: admin.pubkey(), config: config() };
    let replacement = Pubkey::new_unique();
    assert_eq!(cluster.call(administer(), instruction::SetPlatformSigners { operator, approver: operator }, &[&admin]), refused(EscrowError::RoleConflict));
    assert_eq!(cluster.call(administer(), instruction::SetPlatformSigners { operator, approver: guardian }, &[&admin]), refused(EscrowError::RoleConflict));
    assert_eq!(cluster.call(administer(), instruction::SetPlatformSigners { operator: replacement, approver }, &[&admin]), Ok(()));
    assert_eq!(cluster.read::<Config>(config()).operator, replacement);
}

#[test]
fn independent_roles_are_handed_over_only_by_their_holder() {
    let mut cluster = Cluster::initialized();
    let (admin, guardian, co_signer, successor) =
        (cluster.admin.insecure_clone(), cluster.guardian.insecure_clone(), cluster.co_signer.insecure_clone(), cluster.stranger.insecure_clone());
    let guardian_accounts = |guardian: Pubkey, successor: Pubkey| accounts::HandOverGuardian { guardian, successor, config: config() };

    assert_eq!(
        cluster.call(guardian_accounts(admin.pubkey(), successor.pubkey()), instruction::HandOverGuardian {}, &[&admin, &successor]),
        refused(EscrowError::NotAuthorized)
    );
    assert_eq!(
        cluster.call(guardian_accounts(guardian.pubkey(), co_signer.pubkey()), instruction::HandOverGuardian {}, &[&guardian, &co_signer]),
        refused(EscrowError::RoleConflict)
    );
    cluster.call(guardian_accounts(guardian.pubkey(), successor.pubkey()), instruction::HandOverGuardian {}, &[&guardian, &successor]).unwrap();
    // The former guardian is free again, so it can become the co-signer.
    let accounts = accounts::HandOverCoSigner { co_signer: co_signer.pubkey(), successor: guardian.pubkey(), config: config() };
    cluster.call(accounts, instruction::HandOverCoSigner {}, &[&co_signer, &guardian]).unwrap();
    let config = cluster.read::<Config>(config());
    assert_eq!((config.guardian, config.co_signer), (successor.pubkey(), guardian.pubkey()));
}

#[test]
fn history_grows_from_the_latest_root_only() {
    let mut cluster = Cluster::initialized();
    let kind = HistoryKind::Ledger;
    assert_eq!(cluster.anchor_history(kind, [1; 32], [9; 32], 10), refused(EscrowError::StalePreviousRoot));
    assert_eq!(cluster.anchor_history(kind, [1; 32], [0; 32], 10), Ok(()));
    assert_eq!(cluster.anchor_history(kind, [2; 32], [0; 32], 20), refused(EscrowError::StalePreviousRoot));
    assert_eq!(cluster.anchor_history(kind, [2; 32], [1; 32], 9), refused(EscrowError::RecordCountDecreased));
    assert_eq!(cluster.anchor_history(kind, [2; 32], [1; 32], 20), Ok(()));
    assert_eq!(cluster.anchor_history(HistoryKind::Audit, [3; 32], [0; 32], 1), Ok(()));
}
