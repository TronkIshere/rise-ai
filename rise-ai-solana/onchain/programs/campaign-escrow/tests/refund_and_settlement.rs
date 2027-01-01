mod common;

use campaign_escrow::constants::CONTRIBUTION_SEED;
use campaign_escrow::error::EscrowError;
use campaign_escrow::state::Contribution;
use campaign_escrow::EscrowStatus;
use common::*;

const REFUND: [u8; 16] = [70; 16];

#[test]
fn a_donation_is_recorded_once_and_minted_into_the_vault() {
    let mut cluster = Cluster::funded([0; 32]);
    cluster.assert_backed();
    assert!(cluster.contribute(DONATION, 1_000, [0; 32]).is_err());
    assert_eq!(cluster.contribute([5; 16], 0, [0; 32]), refused(EscrowError::BadAmount));
    cluster.assert_backed();
}

#[test]
fn a_refund_never_exceeds_the_donation_and_ignores_a_pause_or_a_freeze() {
    let mut cluster = Cluster::funded([0; 32]);
    cluster.contribute([5; 16], 500, [0; 32]).unwrap();
    cluster.set_paused(true).unwrap();
    cluster.change_status(EscrowStatus::Frozen).unwrap();
    assert_eq!(cluster.reserve_refund(REFUND, 1_001), refused(EscrowError::ExceedsRefundable));
    cluster.reserve_refund(REFUND, 700).unwrap();
    assert_eq!(cluster.reserve_refund([71; 16], 301), refused(EscrowError::ExceedsRefundable));
    cluster.record_refund(REFUND).unwrap();
    assert_eq!(cluster.record_refund(REFUND), refused(EscrowError::InvalidRecordStatus));
    cluster.reserve_refund([71; 16], 300).unwrap();
    cluster.release_refund_reservation([71; 16]).unwrap();
    assert_eq!(cluster.record_refund([71; 16]), refused(EscrowError::InvalidRecordStatus));
    let contribution = cluster.read::<Contribution>(record(CONTRIBUTION_SEED, &DONATION));
    assert_eq!((contribution.refunded, contribution.refund_reserved), (700, 0));
    assert_eq!(cluster.escrow().available, 800);
    cluster.assert_backed();
}

#[test]
fn money_reserved_for_a_release_cannot_be_refunded() {
    let mut cluster = Cluster::funded([0; 32]);
    cluster.reserve([30; 16], 600).unwrap();
    assert_eq!(cluster.reserve_refund(REFUND, 401), refused(EscrowError::InsufficientAvailable));
}

#[test]
fn settlement_is_final_and_pays_each_donation_once() {
    let mut cluster = Cluster::funded([0; 32]);
    cluster.reserve([30; 16], 100).unwrap();
    assert_eq!(cluster.settlement_refund([80; 16], 10), refused(EscrowError::InvalidEscrowStatus));
    assert_eq!(cluster.change_status(EscrowStatus::Settlement), refused(EscrowError::OutstandingReservations));
    cluster.cancel_reservation([30; 16]).unwrap();
    cluster.change_status(EscrowStatus::Settlement).unwrap();
    assert_eq!(cluster.change_status(EscrowStatus::Active), refused(EscrowError::InvalidEscrowStatus));
    cluster.settlement_refund([80; 16], 400).unwrap();
    assert!(cluster.settlement_refund([80; 16], 400).is_err());
    assert_eq!(cluster.settlement_refund([81; 16], 601), refused(EscrowError::ExceedsRefundable));
    cluster.assert_backed();
}

#[test]
fn an_adjustment_changes_the_supply_with_the_ledger_and_applies_once() {
    let mut cluster = Cluster::funded([0; 32]);
    cluster.adjust([90; 16], true, 50).unwrap();
    assert!(cluster.adjust([90; 16], true, 50).is_err());
    assert_eq!(cluster.adjust([91; 16], false, 1_051), refused(EscrowError::InsufficientAvailable));
    cluster.adjust([91; 16], false, 1_050).unwrap();
    assert_eq!(cluster.escrow().available, 0);
    cluster.assert_backed();
}
