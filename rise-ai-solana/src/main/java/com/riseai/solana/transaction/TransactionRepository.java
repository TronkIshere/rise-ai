package com.riseai.solana.transaction;

import com.riseai.solana.program.EscrowProgram;
import com.riseai.solana.rpc.SolanaRpc;
import com.riseai.solana.signer.SignerRole;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class TransactionRepository {

    private static final String SCOPE = " genesis_hash = :genesis AND program_id = :programId ";
    private static final RowMapper<TransactionRecord> ROW = (rs, n) -> new TransactionRecord(rs.getLong("id"), rs.getString("operation_key"),
            SignerRole.valueOf(rs.getString("signer_role")), rs.getString("instruction_hash"), rs.getString("wire_transaction"),
            rs.getString("signature"), List.of(rs.getString("expired_signatures").split(" ")).stream().filter(s -> !s.isEmpty()).toList(),
            rs.getLong("last_valid_block_height"), TransactionState.valueOf(rs.getString("state")), rs.getObject("slot", Long.class),
            rs.getString("error"), rs.getInt("expiry_observations"), rs.getLong("version"));

    private final JdbcClient jdbc;
    private final String genesis;
    private final String programId;

    public TransactionRepository(JdbcClient jdbc, EscrowProgram program, SolanaRpc rpc) {
        this.jdbc = jdbc;
        this.genesis = rpc.genesisHash();
        this.programId = program.manifest().programId();
    }

    private JdbcClient.StatementSpec scoped(String sql) {
        return jdbc.sql(sql).param("genesis", genesis).param("programId", programId);
    }

    public Optional<TransactionRecord> find(String operationKey) {
        return scoped("SELECT * FROM solana_transactions WHERE" + SCOPE + "AND operation_key = :key").param("key", operationKey).query(ROW).optional();
    }

    public List<TransactionRecord> findUnsettled(int limit) {
        return scoped("SELECT * FROM solana_transactions WHERE" + SCOPE + "AND state IN ('SIGNED', 'SUBMITTED', 'CONFIRMED') ORDER BY updated_at LIMIT :limit")
                .param("limit", limit).query(ROW).list();
    }

    public long highestSlot() {
        return scoped("SELECT COALESCE(MAX(slot), 0) FROM solana_transactions WHERE" + SCOPE).query(Long.class).single();
    }

    /** Throws DuplicateKeyException when another request stored the same operation first. */
    public void insert(String operationKey, SignerRole role, String instructionHash, SignedTransaction signed, long lastValidBlockHeight) {
        scoped("INSERT INTO solana_transactions (genesis_hash, program_id, operation_key, signer_role, instruction_hash, wire_transaction, signature, "
                + "expired_signatures, last_valid_block_height, state) VALUES (:genesis, :programId, :key, :role, :hash, :wire, :signature, '', :height, 'SIGNED')")
                .param("key", operationKey).param("role", role.name()).param("hash", instructionHash).param("wire", signed.wire())
                .param("signature", signed.signature()).param("height", lastValidBlockHeight).update();
    }

    /** False when another thread changed the record since it was read; that thread's result stands. */
    public boolean update(TransactionRecord record) {
        return jdbc.sql("UPDATE solana_transactions SET wire_transaction = :wire, signature = :signature, expired_signatures = :expired, "
                        + "last_valid_block_height = :height, state = :state, slot = :slot, error = :error, expiry_observations = :observations, "
                        + "version = version + 1, updated_at = CURRENT_TIMESTAMP(6) WHERE id = :id AND version = :version")
                .param("wire", record.wireTransaction()).param("signature", record.signature())
                .param("expired", String.join(" ", record.expiredSignatures())).param("height", record.lastValidBlockHeight())
                .param("state", record.state().name()).param("slot", record.slot()).param("error", record.error())
                .param("observations", record.expiryObservations()).param("id", record.id()).param("version", record.version()).update() == 1;
    }
}
