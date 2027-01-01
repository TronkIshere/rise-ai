CREATE TABLE solana_transactions (
    id                      BIGINT        NOT NULL AUTO_INCREMENT PRIMARY KEY,
    genesis_hash            VARCHAR(44)   NOT NULL,
    program_id              VARCHAR(44)   NOT NULL,
    operation_key           VARCHAR(190)  NOT NULL,
    signer_role             VARCHAR(12)   NOT NULL,
    instruction_hash        CHAR(64)      NOT NULL,
    wire_transaction        VARCHAR(2000) NOT NULL,
    signature               VARCHAR(88)   NOT NULL,
    -- Signatures of expired attempts, space separated, newest last.
    expired_signatures      TEXT          NOT NULL,
    last_valid_block_height BIGINT        NOT NULL,
    state                   VARCHAR(12)   NOT NULL,
    slot                    BIGINT        NULL,
    error                   VARCHAR(200)  NULL,
    expiry_observations     INT           NOT NULL DEFAULT 0,
    version                 BIGINT        NOT NULL DEFAULT 0,
    created_at              DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    updated_at              DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT uk_solana_transactions_operation UNIQUE (genesis_hash, program_id, operation_key),
    CONSTRAINT ck_solana_transactions_state CHECK (state IN ('SIGNED', 'SUBMITTED', 'CONFIRMED', 'FINALIZED', 'FAILED')),
    KEY ix_solana_transactions_state (genesis_hash, program_id, state)
) ENGINE = InnoDB;
