package com.riseai.util;

import java.nio.ByteBuffer;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;

/**
 * Mirrors the program's open_donor_dispute, so the platform relays only proofs the program will accept. The donation's dispute root is
 * a Merkle root over its milestones: leaf = sha256(0x00 ++ id ++ sha256(milestoneSecret)), node = sha256(0x01 ++ left ++ right).
 */
public final class DisputeProofs {
    public static final int MAX_PROOF_LENGTH = 5;
    private static final String HEX32 = "0x[0-9a-fA-F]{64}";

    private DisputeProofs() {
    }

    public static boolean valid(String root, UUID milestoneId, String milestoneSecret, int leafIndex, List<String> proof) {
        if (root == null || milestoneSecret == null || !milestoneSecret.matches(HEX32) || leafIndex < 0 || proof == null
                || proof.size() > MAX_PROOF_LENGTH || !proof.stream().allMatch(node -> node != null && node.matches(HEX32))) {
            return false;
        }
        byte[] id = ByteBuffer.allocate(16).putLong(milestoneId.getMostSignificantBits()).putLong(milestoneId.getLeastSignificantBits()).array();
        byte[] node = sha256(new byte[]{0}, id, sha256(bytes(milestoneSecret)));
        int index = leafIndex;
        for (String sibling : proof) {
            node = index % 2 == 0 ? sha256(new byte[]{1}, node, bytes(sibling)) : sha256(new byte[]{1}, bytes(sibling), node);
            index /= 2;
        }
        return index == 0 && MessageDigest.isEqual(node, bytes(root));
    }

    private static byte[] bytes(String hex) {
        return HexFormat.of().parseHex(hex.substring(2));
    }

    private static byte[] sha256(byte[]... parts) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            for (byte[] part : parts) {
                digest.update(part);
            }
            return digest.digest();
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException(ex);
        }
    }
}
