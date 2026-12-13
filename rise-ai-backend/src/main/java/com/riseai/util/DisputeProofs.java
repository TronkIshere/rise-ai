package com.riseai.util;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

/**
 * Mirrors CampaignEscrow.openDonorDispute, so the platform relays only proofs the contract will accept and never pays gas for a
 * guess. leaf = sha256(milestoneId ++ sha256(milestoneSecret)); root = sha256(leaf_1 ++ ... ++ leaf_n).
 */
public final class DisputeProofs {
    public static final int MAX_LEAVES = 64;
    private static final String HEX32 = "0x[0-9a-fA-F]{64}";

    private DisputeProofs() {
    }

    public static boolean valid(String root, UUID milestoneId, String milestoneSecret, List<String> leaves) {
        if (root == null || milestoneSecret == null || !milestoneSecret.matches(HEX32) || leaves == null || leaves.isEmpty()
                || leaves.size() > MAX_LEAVES || !leaves.stream().allMatch(l -> l != null && l.matches(HEX32))) {
            return false;
        }
        byte[] concatenated = new byte[32 * leaves.size()];
        for (int i = 0; i < leaves.size(); i++) {
            System.arraycopy(bytes(leaves.get(i)), 0, concatenated, 32 * i, 32);
        }
        if (!hex(sha256(concatenated)).equalsIgnoreCase(root)) {
            return false;
        }
        String leaf = leaf(milestoneId, milestoneSecret);
        return leaves.stream().anyMatch(leaf::equalsIgnoreCase);
    }

    public static String leaf(UUID milestoneId, String milestoneSecret) {
        return hex(sha256(concat(bytes(ChainValues.bytes32(milestoneId)), sha256(bytes(milestoneSecret)))));
    }

    private static byte[] concat(byte[] a, byte[] b) {
        byte[] out = new byte[a.length + b.length];
        System.arraycopy(a, 0, out, 0, a.length);
        System.arraycopy(b, 0, out, a.length, b.length);
        return out;
    }

    private static byte[] bytes(String hex) {
        return HexFormat.of().parseHex(hex.substring(2));
    }

    private static String hex(byte[] bytes) {
        return "0x" + HexFormat.of().formatHex(bytes);
    }

    private static byte[] sha256(byte[] input) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(input);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
