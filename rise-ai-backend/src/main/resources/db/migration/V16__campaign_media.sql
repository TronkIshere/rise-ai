ALTER TABLE campaigns ADD COLUMN media_revision BIGINT NOT NULL DEFAULT 0;

CREATE TABLE campaign_media (
    id CHAR(36) NOT NULL PRIMARY KEY,
    owner_id CHAR(36) NOT NULL,
    campaign_id CHAR(36),
    source VARCHAR(12) NOT NULL,
    state VARCHAR(12) NOT NULL,
    slot TINYINT UNSIGNED,
    width INT,
    height INT,
    byte_count INT,
    content LONGBLOB,
    legacy_url VARCHAR(500),
    created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    expires_at DATETIME(6),
    UNIQUE KEY uq_media_slot(campaign_id,slot),
    INDEX ix_media_cleanup(state,expires_at),
    INDEX ix_media_quota(owner_id,source),
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id),
    FOREIGN KEY (owner_id) REFERENCES users(id),
    CHECK ((state='ATTACHED' AND campaign_id IS NOT NULL AND slot IS NOT NULL AND slot<=10)
        OR (state='TEMP' AND slot IS NULL AND expires_at IS NOT NULL) OR (state='RETIRED' AND slot IS NULL)),
    CHECK ((source='LEGACY_URL' AND legacy_url IS NOT NULL AND content IS NULL)
        OR (source='UPLOAD' AND legacy_url IS NULL AND content IS NOT NULL AND width IS NOT NULL
            AND height IS NOT NULL AND byte_count IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO campaign_media(id,owner_id,campaign_id,source,state,slot,legacy_url)
SELECT UUID(), creator_id,id,'LEGACY_URL','ATTACHED',0,cover_image_url
FROM campaigns WHERE REGEXP_LIKE(cover_image_url,'^https://[^[:space:]]+$','c');

INSERT INTO campaign_media(id,owner_id,campaign_id,source,state,slot,legacy_url)
SELECT UUID(),c.creator_id,c.id,'LEGACY_URL','ATTACHED',j.pos,j.url
FROM campaigns c JOIN JSON_TABLE(COALESCE(c.gallery_image_urls,JSON_ARRAY()), '$[*]'
    COLUMNS(pos FOR ORDINALITY,url VARCHAR(500) PATH '$')) j
WHERE j.pos<=10 AND REGEXP_LIKE(j.url,'^https://[^[:space:]]+$','c');

CREATE TABLE campaign_media_operation (
    owner_id CHAR(36) NOT NULL,
    operation_type VARCHAR(12) NOT NULL,
    request_key VARBINARY(100) NOT NULL,
    fingerprint BINARY(32) NOT NULL,
    result_id CHAR(36) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY(owner_id,operation_type,request_key),
    INDEX ix_media_operation_expiry(created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Keep a short rolling window even when the associated file is cancelled or purged.
CREATE TABLE image_write_window (
    owner_id CHAR(36) NOT NULL,
    written_at DATETIME(6) NOT NULL,
    INDEX ix_write_owner(owner_id,written_at),
    INDEX ix_write_cleanup(written_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO image_write_window SELECT owner_id,created_at FROM milestone_image
WHERE created_at > UTC_TIMESTAMP(6) - INTERVAL 60 SECOND;
