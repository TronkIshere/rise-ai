package com.riseai.solana.transaction;

import com.fasterxml.jackson.databind.JsonNode;
import com.riseai.solana.api.ApiException;
import com.riseai.solana.program.ProgramIdl;
import com.riseai.solana.rpc.RpcErrorException;
import com.riseai.solana.rpc.RpcException;
import com.riseai.solana.rpc.SolanaRpc;
import com.riseai.solana.rpc.SolanaRpc.Blockhash;
import com.riseai.solana.rpc.SolanaRpc.FinalizedBlock;
import com.riseai.solana.rpc.SolanaRpc.SignatureStatus;
import com.riseai.solana.rpc.SolanaRpc.SignatureStatuses;
import com.riseai.solana.signer.PlatformSigners;
import com.riseai.solana.signer.SignerRole;
import org.p2p.solanaj.core.AccountMeta;
import org.p2p.solanaj.core.TransactionInstruction;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;

/**
 * Lands each operation exactly once. The signed bytes are stored before they are sent, a lost reply is answered by sending the
 * same bytes again, and a new signature is made only after the old one can no longer land: its blockhash expired at a finalized
 * block and a node that has seen that block does not know the signature.
 */
@Service
public class TransactionService {

    private static final Logger log = LoggerFactory.getLogger(TransactionService.class);
    private static final int BATCH = 50;
    private static final int OBSERVATIONS_BEFORE_RESIGNING = 2;
    /** The System Program's "insufficient lamports": the signer needs SOL, and the operation itself is still valid. */
    private static final int INSUFFICIENT_LAMPORTS = 1;

    private final TransactionRepository repository;
    private final SolanaRpc rpc;
    private final PlatformSigners signers;
    private final ProgramIdl idl;

    public TransactionService(TransactionRepository repository, SolanaRpc rpc, PlatformSigners signers, ProgramIdl idl) {
        this.repository = repository;
        this.rpc = rpc;
        this.signers = signers;
        this.idl = idl;
        rpc.observeSlot(repository.highestSlot());
    }

    public TransactionRecord submit(String operationKey, SignerRole role, TransactionInstruction instruction) {
        String hash = hash(instruction);
        TransactionRecord existing = repository.find(operationKey).orElse(null);
        if (existing == null) {
            Blockhash blockhash = rpc.latestBlockhash();
            SignedTransaction signed = SignedTransaction.sign(instruction, blockhash.hash(), signers.get(role));
            try {
                repository.insert(operationKey, role, hash, signed, blockhash.lastValidBlockHeight());
                return broadcast(repository.find(operationKey).orElseThrow(), true);
            } catch (DuplicateKeyException raced) {
                existing = repository.find(operationKey).orElseThrow();
            }
        }
        if (!existing.instructionHash().equals(hash)) {
            throw new ApiException(409, "IDEMPOTENCY_CONFLICT", "this operation key was used for another instruction");
        }
        return existing;
    }

    @Scheduled(fixedDelayString = "${solana.reconcile-interval}")
    public void reconcile() {
        List<TransactionRecord> unsettled = repository.findUnsettled(BATCH);
        if (unsettled.isEmpty()) {
            return;
        }
        try {
            FinalizedBlock finalized = rpc.finalizedBlock();
            unsettled.forEach(record -> reconcile(record, finalized));
        } catch (RpcException e) {
            log.warn("Unsettled transactions will be checked again: {}", e.getMessage());
        }
    }

    private TransactionRecord reconcile(TransactionRecord record, FinalizedBlock finalized) {
        List<String> signatures = new ArrayList<>(record.expiredSignatures());
        signatures.add(record.signature());
        SignatureStatuses observed = rpc.signatureStatuses(signatures);
        for (int i = 0; i < signatures.size(); i++) {
            SignatureStatus status = observed.statuses().get(i);
            if (status != null) {
                return landed(record.withSignature(signatures.get(i)), status);
            }
        }
        boolean expired = finalized.height() > record.lastValidBlockHeight() && observed.contextSlot() >= finalized.slot();
        if (!expired) {
            return signers.available() ? broadcast(record, false) : record;
        }
        if (record.expiryObservations() + 1 < OBSERVATIONS_BEFORE_RESIGNING) {
            return save(record.withExpiryObservation());
        }
        return signers.available() ? resign(record) : record;
    }

    private TransactionRecord landed(TransactionRecord record, SignatureStatus status) {
        if (!status.error().isNull() && !status.error().isMissingNode()) {
            return save(record.with(TransactionState.FAILED, status.slot(), describe(status.error())));
        }
        TransactionState state = switch (status.status()) {
            case "finalized" -> TransactionState.FINALIZED;
            case "confirmed" -> TransactionState.CONFIRMED;
            default -> TransactionState.SUBMITTED;
        };
        if (state != TransactionState.SUBMITTED) {
            rpc.observeSlot(status.slot());
        }
        return save(record.with(state, status.slot(), null));
    }

    private TransactionRecord resign(TransactionRecord record) {
        Blockhash blockhash = rpc.latestBlockhash();
        SignedTransaction signed = SignedTransaction.resign(record.wireTransaction(), blockhash.hash(), signers.get(record.signerRole()));
        TransactionRecord next = record.resigned(signed, blockhash.lastValidBlockHeight());
        // Another thread may have signed a new attempt already; only the stored one may be sent.
        return repository.update(next) ? broadcast(reload(next), true) : reload(next);
    }

    /** {@code firstSend}: these bytes never left the gateway before, so a refusal cannot mean "already done". */
    private TransactionRecord broadcast(TransactionRecord record, boolean firstSend) {
        try {
            rpc.sendTransaction(record.wireTransaction());
            return save(record.with(TransactionState.SUBMITTED, record.slot(), null));
        } catch (RpcErrorException rejected) {
            return rejected(record, rejected, firstSend);
        } catch (RpcException unknown) {
            log.warn("No answer for transaction {}; it will be checked again: {}", record.operationKey(), unknown.getMessage());
            return record;
        }
    }

    /** A refused simulation broadcasts nothing. It is final only when the program itself refused the instruction. */
    private TransactionRecord rejected(TransactionRecord record, RpcErrorException rejected, boolean firstSend) {
        JsonNode error = rejected.transactionError();
        if ("AlreadyProcessed".equals(error.asText())) {
            return save(record.with(TransactionState.SUBMITTED, record.slot(), null));
        }
        JsonNode reason = error.path("InstructionError").path(1);
        boolean outOfSol = reason.path("Custom").asInt() == INSUFFICIENT_LAMPORTS;
        if (reason.isMissingNode() || outOfSol || !firstSend) {
            log.warn("Transaction {} was not accepted and will be retried: {} {}", record.operationKey(), rejected.getMessage(), error);
            return outOfSol ? save(record.withError("INSUFFICIENT_SOL")) : record;
        }
        return save(record.with(TransactionState.FAILED, null, describe(error)));
    }

    private String describe(JsonNode error) {
        JsonNode code = error.path("InstructionError").path(1).path("Custom");
        return code.isInt() ? idl.errorName(code.asInt()) : error.toString();
    }

    private TransactionRecord save(TransactionRecord record) {
        repository.update(record);
        return reload(record);
    }

    private TransactionRecord reload(TransactionRecord record) {
        return repository.find(record.operationKey()).orElseThrow();
    }

    private static String hash(TransactionInstruction instruction) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            digest.update(instruction.getProgramId().toByteArray());
            for (AccountMeta account : instruction.getKeys()) {
                digest.update(account.getPublicKey().toByteArray());
            }
            return HexFormat.of().formatHex(digest.digest(instruction.getData()));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
