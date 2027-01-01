package com.riseai.solana.transaction;

import org.p2p.solanaj.core.Account;
import org.p2p.solanaj.core.Transaction;
import org.p2p.solanaj.core.TransactionInstruction;
import org.p2p.solanaj.utils.Base58;
import org.p2p.solanaj.utils.TweetNaclFast;

import java.util.Arrays;
import java.util.Base64;

/** A legacy transaction with exactly one signature: one count byte, 64 signature bytes, then the signed message. */
record SignedTransaction(String wire, String signature) {

    private static final int MAX_SIZE = 1232;
    private static final int SIGNATURE_START = 1;
    private static final int MESSAGE_START = 65;
    private static final int ACCOUNT_COUNT = MESSAGE_START + 3;
    private static final int KEY_LENGTH = 32;

    static SignedTransaction sign(TransactionInstruction instruction, String blockhash, Account signer) {
        Transaction transaction = new Transaction();
        transaction.addInstruction(instruction);
        transaction.setRecentBlockHash(blockhash);
        transaction.sign(signer);
        return of(transaction.serialize());
    }

    /** Signs the same message again with a new blockhash, so a retry can never carry a different instruction. */
    static SignedTransaction resign(String wire, String blockhash, Account signer) {
        byte[] bytes = Base64.getDecoder().decode(wire);
        // A transaction of 1,232 bytes holds fewer than 128 accounts, so the compact account count is always one byte.
        int blockhashStart = ACCOUNT_COUNT + 1 + bytes[ACCOUNT_COUNT] * KEY_LENGTH;
        System.arraycopy(Base58.decode(blockhash), 0, bytes, blockhashStart, KEY_LENGTH);
        byte[] message = Arrays.copyOfRange(bytes, MESSAGE_START, bytes.length);
        byte[] signature = new TweetNaclFast.Signature(new byte[0], signer.getSecretKey()).detached(message);
        System.arraycopy(signature, 0, bytes, SIGNATURE_START, signature.length);
        return of(bytes);
    }

    private static SignedTransaction of(byte[] bytes) {
        if (bytes.length > MAX_SIZE) {
            throw new IllegalArgumentException("The transaction needs " + bytes.length + " bytes; Solana allows " + MAX_SIZE);
        }
        return new SignedTransaction(Base64.getEncoder().encodeToString(bytes), Base58.encode(Arrays.copyOfRange(bytes, SIGNATURE_START, MESSAGE_START)));
    }
}
