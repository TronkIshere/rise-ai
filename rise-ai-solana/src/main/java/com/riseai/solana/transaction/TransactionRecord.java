package com.riseai.solana.transaction;

import com.riseai.solana.signer.SignerRole;

import java.util.ArrayList;
import java.util.List;

public record TransactionRecord(long id, String operationKey, SignerRole signerRole, String instructionHash, String wireTransaction,
                                String signature, List<String> expiredSignatures, long lastValidBlockHeight, TransactionState state,
                                Long slot, String error, int expiryObservations, long version) {

    TransactionRecord with(TransactionState state, Long slot, String error) {
        return new TransactionRecord(id, operationKey, signerRole, instructionHash, wireTransaction, signature, expiredSignatures,
                lastValidBlockHeight, state, slot, error, 0, version);
    }

    /** An earlier attempt landed after all, so it becomes the record's signature. */
    TransactionRecord withSignature(String landed) {
        return new TransactionRecord(id, operationKey, signerRole, instructionHash, wireTransaction, landed, expiredSignatures,
                lastValidBlockHeight, state, slot, error, expiryObservations, version);
    }

    /** Keeps the expiry observations: a transaction that waits for SOL still has to expire before it is signed again. */
    TransactionRecord withError(String error) {
        return new TransactionRecord(id, operationKey, signerRole, instructionHash, wireTransaction, signature, expiredSignatures,
                lastValidBlockHeight, state, slot, error, expiryObservations, version);
    }

    TransactionRecord withExpiryObservation() {
        return new TransactionRecord(id, operationKey, signerRole, instructionHash, wireTransaction, signature, expiredSignatures,
                lastValidBlockHeight, state, slot, error, expiryObservations + 1, version);
    }

    TransactionRecord resigned(SignedTransaction next, long lastValidBlockHeight) {
        List<String> expired = new ArrayList<>(expiredSignatures);
        expired.add(signature);
        return new TransactionRecord(id, operationKey, signerRole, instructionHash, next.wire(), next.signature(), expired,
                lastValidBlockHeight, TransactionState.SIGNED, null, null, 0, version);
    }
}
