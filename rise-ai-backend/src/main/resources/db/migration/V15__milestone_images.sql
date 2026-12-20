-- Private object store. Blob bytes never enter milestone list queries.
CREATE TABLE milestone_image (
    id CHAR(36) NOT NULL PRIMARY KEY,
    campaign_id CHAR(36) NOT NULL,
    owner_id CHAR(36) NOT NULL,
    state VARCHAR(12) NOT NULL,
    width INT NOT NULL,
    height INT NOT NULL,
    byte_count INT NOT NULL,
    media_type VARCHAR(32) NOT NULL DEFAULT 'image/webp',
    content LONGBLOB NOT NULL,
    created_at DATETIME(6) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    INDEX ix_image_cleanup (state, expires_at),
    INDEX ix_image_quota (owner_id, created_at),
    CONSTRAINT fk_image_campaign FOREIGN KEY (campaign_id) REFERENCES campaigns(id),
    CONSTRAINT fk_image_owner FOREIGN KEY (owner_id) REFERENCES users(id),
    CONSTRAINT ck_image_state CHECK (state IN ('TEMP','ATTACHED','RETIRED'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE campaign_milestones
    ADD COLUMN image_id CHAR(36) NULL,
    ADD COLUMN image_width INT NULL,
    ADD COLUMN image_height INT NULL,
    ADD UNIQUE KEY uq_milestone_image (image_id),
    ADD CONSTRAINT fk_milestone_image FOREIGN KEY (image_id) REFERENCES milestone_image(id);

CREATE TABLE milestone_operation (
    campaign_id CHAR(36) NOT NULL,
    owner_id CHAR(36) NOT NULL,
    operation_type VARCHAR(12) NOT NULL,
    request_key VARBINARY(100) NOT NULL,
    fingerprint BINARY(32) NOT NULL,
    result_id CHAR(36) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY(campaign_id, owner_id, operation_type, request_key),
    INDEX ix_operation_expiry(created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
