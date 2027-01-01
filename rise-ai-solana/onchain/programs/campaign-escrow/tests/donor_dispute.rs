mod common;

use campaign_escrow::constants::DONOR_DISPUTE_MAX;
use campaign_escrow::error::EscrowError;
use common::*;
use solana_sha256_hasher::hashv;

const REQUEST: [u8; 16] = [30; 16];
const ROOT_SECRET: [u8; 32] = [42; 32];

fn secret(milestone: &[u8; 16]) -> [u8; 32] {
    hashv(&[&ROOT_SECRET, milestone]).to_bytes()
}

fn leaf(milestone: &[u8; 16]) -> [u8; 32] {
    hashv(&[&[0], milestone, hashv(&[&secret(milestone)]).as_ref()]).to_bytes()
}

fn root() -> [u8; 32] {
    hashv(&[&[1], &leaf(&MILESTONE), &leaf(&OTHER_MILESTONE)]).to_bytes()
}

/// The same vector is asserted in the backend's DisputeProofsTest and the frontend's donor-chain-dispute test.
#[test]
fn the_dispute_root_matches_the_shared_vector() {
    let hex: String = root().iter().map(|byte| format!("{byte:02x}")).collect();
    assert_eq!(hex, "af520c9e17196c9503e24ebbabad2e1e72a90a7356086821f53be04056db6b07");
}

#[test]
fn a_donor_stops_a_release_without_the_platform_and_only_once() {
    let mut cluster = Cluster::funded(root());
    let (guardian, operator, stranger) = (cluster.guardian.insecure_clone(), cluster.operator.insecure_clone(), cluster.stranger.insecure_clone());
    cluster.queue_release_of(REQUEST, 500);
    cluster.advance(DELAY);

    let proof = vec![leaf(&OTHER_MILESTONE)];
    let invalid = refused(EscrowError::BadDisputeProof);
    assert_eq!(cluster.open_donor_dispute(MILESTONE, secret(&OTHER_MILESTONE), 0, proof.clone()), invalid);
    assert_eq!(cluster.open_donor_dispute(MILESTONE, secret(&MILESTONE), 1, proof.clone()), invalid);
    assert_eq!(cluster.open_donor_dispute(MILESTONE, secret(&MILESTONE), 2, proof.clone()), invalid);
    assert_eq!(cluster.open_donor_dispute(MILESTONE, secret(&MILESTONE), 0, vec![[0; 32]; 6]), invalid);
    cluster.open_donor_dispute(MILESTONE, secret(&MILESTONE), 0, proof.clone()).unwrap();
    assert!(cluster.open_donor_dispute(MILESTONE, secret(&MILESTONE), 0, proof).is_err());
    assert_eq!(cluster.execute(REQUEST), refused(EscrowError::MilestoneDisputed));

    assert_eq!(cluster.close_donor_dispute(&operator), refused(EscrowError::NotExpired));
    cluster.advance(DONOR_DISPUTE_MAX);
    cluster.close_donor_dispute(&stranger).unwrap();
    assert_eq!(cluster.close_donor_dispute(&guardian), refused(EscrowError::InvalidRecordStatus));
    cluster.execute(REQUEST).unwrap();
}

#[test]
fn a_donation_without_a_root_or_without_money_cannot_dispute() {
    let proof = vec![leaf(&OTHER_MILESTONE)];
    let mut anonymous = Cluster::funded([0; 32]);
    assert_eq!(anonymous.open_donor_dispute(MILESTONE, secret(&MILESTONE), 0, proof.clone()), refused(EscrowError::BadDisputeProof));

    let mut refunded = Cluster::funded(root());
    refunded.reserve_refund([70; 16], 1_000).unwrap();
    refunded.record_refund([70; 16]).unwrap();
    assert_eq!(refunded.open_donor_dispute(MILESTONE, secret(&MILESTONE), 0, proof), refused(EscrowError::InvalidRecordStatus));
}
