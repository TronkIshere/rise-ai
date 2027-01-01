mod common;

use anchor_lang::prelude::Pubkey;
use campaign_escrow::constants::*;
use campaign_escrow::error::EscrowError;
use campaign_escrow::state::{Config, Reservation, ReservationStatus};
use campaign_escrow::EscrowStatus;
use common::*;

const REQUEST: [u8; 16] = [30; 16];

#[test]
fn the_largest_campaign_opens_in_one_transaction() {
    let mut cluster = Cluster::initialized();
    let plan: Vec<_> = (0..MAX_MILESTONES as u8).map(|i| ([i + 1; 16], 10)).collect();
    assert_eq!(cluster.open(&plan, 320, DELAY), Ok(()));
    assert_eq!(cluster.escrow().milestones.len(), MAX_MILESTONES);
}

#[test]
fn invalid_campaign_terms_are_refused() {
    let mut cluster = Cluster::initialized();
    let bad = refused(EscrowError::BadTerms);
    assert_eq!(cluster.open(&[(MILESTONE, 600), (OTHER_MILESTONE, 400)], 999, DELAY), bad);
    assert_eq!(cluster.open(&[(MILESTONE, 500), (MILESTONE, 500)], 1_000, DELAY), bad);
    assert_eq!(cluster.open(&[(MILESTONE, 0), (OTHER_MILESTONE, 1_000)], 1_000, DELAY), bad);
    assert_eq!(cluster.open(&[], 0, DELAY), bad);
    assert_eq!(cluster.open(&[(MILESTONE, 1_000)], 1_000, 59), bad);
    assert_eq!(cluster.open(&[(MILESTONE, 1_000)], 1_000, MAX_RELEASE_DELAY + 1), bad);
}

#[test]
fn a_release_passes_every_gate_and_reaches_only_the_fixed_beneficiary() {
    let mut cluster = Cluster::funded([0; 32]);
    let (co_signer, operator, beneficiary, stranger) = (
        cluster.co_signer.insecure_clone(),
        cluster.operator.insecure_clone(),
        cluster.beneficiary.insecure_clone(),
        cluster.stranger.insecure_clone(),
    );
    assert_eq!(cluster.reserve(REQUEST, 601), refused(EscrowError::ExceedsPlanned));
    cluster.reserve(REQUEST, 600).unwrap();
    assert_eq!(cluster.queue(REQUEST), refused(EscrowError::NotCoSigned));
    assert_eq!(cluster.co_sign(REQUEST, &operator), refused(EscrowError::NotAuthorized));
    cluster.co_sign(REQUEST, &co_signer).unwrap();
    assert_eq!(cluster.co_sign(REQUEST, &co_signer), refused(EscrowError::AlreadyRecorded));
    assert_eq!(cluster.queue(REQUEST), refused(EscrowError::MissingAcceptedEvidence));
    cluster.accept_evidence();
    cluster.queue(REQUEST).unwrap();

    cluster.advance(DELAY - 1);
    assert_eq!(cluster.execute(REQUEST), refused(EscrowError::ReleaseNotDue));
    cluster.advance(1);
    assert_eq!(cluster.execute_to(REQUEST, Pubkey::new_unique()), refused(EscrowError::NotBeneficiary));
    assert_eq!(cluster.record_payout(REQUEST), refused(EscrowError::InvalidRecordStatus));
    cluster.execute(REQUEST).unwrap();
    assert_eq!(cluster.execute(REQUEST), refused(EscrowError::InvalidRecordStatus));
    assert_eq!(cluster.balance(cluster.beneficiary_tokens()), 600);
    cluster.assert_backed();

    assert_eq!(cluster.confirm_receipt(REQUEST, &beneficiary), refused(EscrowError::InvalidRecordStatus));
    cluster.record_payout(REQUEST).unwrap();
    assert_eq!(cluster.record_payout(REQUEST), refused(EscrowError::AlreadyRecorded));
    assert_eq!(cluster.confirm_receipt(REQUEST, &stranger), refused(EscrowError::NotBeneficiary));
    cluster.confirm_receipt(REQUEST, &beneficiary).unwrap();
    assert_eq!(cluster.confirm_receipt(REQUEST, &beneficiary), refused(EscrowError::AlreadyRecorded));
}

#[test]
fn a_queued_release_can_be_cancelled_during_the_window() {
    let mut cluster = Cluster::funded([0; 32]);
    cluster.queue_release_of(REQUEST, 500);
    cluster.cancel_reservation(REQUEST).unwrap();
    cluster.advance(DELAY);
    assert_eq!(cluster.execute(REQUEST), refused(EscrowError::InvalidRecordStatus));
    assert_eq!(cluster.cancel_reservation(REQUEST), refused(EscrowError::InvalidRecordStatus));
    let reservation = cluster.read::<Reservation>(record(RESERVATION_SEED, &REQUEST));
    assert_eq!(reservation.status, ReservationStatus::Cancelled);
    assert_eq!(cluster.escrow().available, 1_000);
    cluster.assert_backed();
}

#[test]
fn a_pause_or_a_freeze_stops_a_queued_release() {
    let mut cluster = Cluster::funded([0; 32]);
    cluster.queue_release_of(REQUEST, 500);
    cluster.advance(DELAY);
    cluster.set_paused(true).unwrap();
    assert_eq!(cluster.execute(REQUEST), refused(EscrowError::Paused));
    assert_eq!(cluster.contribute([5; 16], 1, [0; 32]), refused(EscrowError::Paused));
    cluster.set_paused(false).unwrap();
    cluster.change_status(EscrowStatus::Frozen).unwrap();
    assert_eq!(cluster.execute(REQUEST), refused(EscrowError::InvalidEscrowStatus));
    cluster.change_status(EscrowStatus::Active).unwrap();
    cluster.execute(REQUEST).unwrap();
}

#[test]
fn a_dispute_blocks_the_queue_and_the_execution() {
    let mut cluster = Cluster::funded([0; 32]);
    cluster.queue_release_of(REQUEST, 500);
    cluster.advance(DELAY);
    cluster.open_dispute([40; 16]).unwrap();
    assert_eq!(cluster.execute(REQUEST), refused(EscrowError::MilestoneDisputed));
    cluster.close_dispute([40; 16]).unwrap();
    assert_eq!(cluster.close_dispute([40; 16]), refused(EscrowError::InvalidRecordStatus));
    cluster.execute(REQUEST).unwrap();
}

#[test]
fn a_guardian_hold_blocks_until_it_is_lifted_or_expires() {
    let mut cluster = Cluster::funded([0; 32]);
    let (guardian, stranger) = (cluster.guardian.insecure_clone(), cluster.stranger.insecure_clone());
    cluster.queue_release_of(REQUEST, 500);
    cluster.advance(DELAY);
    assert_eq!(cluster.place_hold([50; 16], &stranger), refused(EscrowError::NotAuthorized));
    cluster.place_hold([50; 16], &guardian).unwrap();
    cluster.place_hold([51; 16], &guardian).unwrap();
    assert_eq!(cluster.execute(REQUEST), refused(EscrowError::MilestoneHeld));
    assert_eq!(cluster.lift_hold([50; 16], &stranger), refused(EscrowError::NotExpired));
    cluster.lift_hold([50; 16], &guardian).unwrap();
    assert_eq!(cluster.execute(REQUEST), refused(EscrowError::MilestoneHeld));
    cluster.advance(GUARDIAN_HOLD_MAX);
    cluster.lift_hold([51; 16], &stranger).unwrap();
    cluster.execute(REQUEST).unwrap();
}

#[test]
fn a_record_of_another_milestone_or_a_rejected_evidence_does_not_unlock_funds() {
    let mut cluster = Cluster::funded([0; 32]);
    let co_signer = cluster.co_signer.insecure_clone();
    cluster.reserve(REQUEST, 100).unwrap();
    cluster.co_sign(REQUEST, &co_signer).unwrap();
    cluster.anchor_evidence([60; 16], OTHER_MILESTONE, [61; 32]).unwrap();
    cluster.decide_evidence([60; 16], true).unwrap();
    cluster.anchor_evidence([62; 16], MILESTONE, [63; 32]).unwrap();
    cluster.decide_evidence([62; 16], false).unwrap();
    assert_eq!(cluster.queue(REQUEST), refused(EscrowError::MissingAcceptedEvidence));
    assert_eq!(cluster.decide_evidence([62; 16], true), refused(EscrowError::InvalidRecordStatus));
    assert_eq!(cluster.anchor_evidence([64; 16], [99; 16], [65; 32]), refused(EscrowError::UnknownMilestone));
}

#[test]
fn reserves_are_attested_by_the_guardian_for_growing_periods() {
    let mut cluster = Cluster::funded([0; 32]);
    let (guardian, operator) = (cluster.guardian.insecure_clone(), cluster.operator.insecure_clone());
    assert_eq!(cluster.attest(202_701, 900, &operator), refused(EscrowError::NotAuthorized));
    cluster.attest(202_701, 900, &guardian).unwrap();
    assert_eq!(cluster.attest(202_701, 1_000, &guardian), refused(EscrowError::BadTerms));
    let reserves = cluster.read::<Config>(config()).reserves;
    assert_eq!((reserves.bank_balance, reserves.held_at_attestation), (900, 1_000));
}
