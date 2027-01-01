package com.riseai.util;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** The same vector is asserted by the program's donor_dispute test and the frontend's donor-chain-dispute test. */
class DisputeProofsTest {
    private static final UUID MILESTONE = UUID.fromString("02020202-0202-0202-0202-020202020202");
    private static final String ROOT = "0xaf520c9e17196c9503e24ebbabad2e1e72a90a7356086821f53be04056db6b07";
    private static final String SECRET = "0x3dae10f910b76b80ec349ad7f874f94250b4e231764e77aed42b4020ab135723";
    private static final List<String> PROOF = List.of("0x15e7aa1be1053c66a9516cef0b5085483a30380bc80113b5c85e8810393c4b2a");

    @Test
    void acceptsOnlyTheProofTheProgramAccepts() {
        assertTrue(DisputeProofs.valid(ROOT, MILESTONE, SECRET, 0, PROOF));
        assertFalse(DisputeProofs.valid(ROOT, MILESTONE, SECRET, 1, PROOF));
        assertFalse(DisputeProofs.valid(ROOT, MILESTONE, SECRET, 2, PROOF));
        assertFalse(DisputeProofs.valid(ROOT, UUID.randomUUID(), SECRET, 0, PROOF));
        assertFalse(DisputeProofs.valid(ROOT, MILESTONE, ROOT, 0, PROOF));
        assertFalse(DisputeProofs.valid(ROOT, MILESTONE, SECRET, 0, List.of()));
    }
}
