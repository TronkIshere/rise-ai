package com.riseai.repository;

import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.security.MessageDigest;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

@Repository
@RequiredArgsConstructor
public class MilestoneImageStore {
    private final JdbcTemplate db;

    public record Image(UUID id, int width, int height, String state, Instant expiresAt) {}

    public void reserveQuota(UUID owner, int size) {
        // Serialize quota checks across campaigns and application instances for this owner.
        String user = owner.toString();
        db.queryForObject("SELECT id FROM users WHERE id=? FOR UPDATE", String.class, user);
        boolean allowed = Boolean.TRUE.equals(db.queryForObject("""
                SELECT COUNT(*) < 100 AND COALESCE(SUM(byte_count),0) + ? <= 104857600
                  AND COALESCE(SUM(created_at > UTC_TIMESTAMP(6) - INTERVAL 1 MINUTE),0) < 10
                FROM milestone_image WHERE owner_id=?
                """, Boolean.class, size, user));
        if (!allowed) throw new ApplicationException(ErrorCode.RATE_LIMITED);
    }

    public void insert(UUID campaign, UUID owner, Image image, byte[] webp) {
        try {
            db.update("""
                    INSERT INTO milestone_image
                    (id,campaign_id,owner_id,width,height,byte_count,content,created_at,expires_at,state)
                    VALUES (?,?,?,?,?,?,?,UTC_TIMESTAMP(6),?,'TEMP')
                    """, image.id().toString(), campaign.toString(), owner.toString(), image.width(), image.height(),
                    webp.length, webp, LocalDateTime.ofInstant(image.expiresAt(), ZoneOffset.UTC));
        } catch (DataAccessResourceFailureException e) {
            throw new ApplicationException(ErrorCode.IMAGE_UNAVAILABLE);
        }
    }

    public Image find(UUID campaign, UUID owner, UUID id) {
        return db.query("""
                SELECT width,height,state,expires_at FROM milestone_image
                WHERE id=? AND campaign_id=? AND owner_id=? FOR UPDATE
                """, (rs, n) -> new Image(id, rs.getInt(1), rs.getInt(2), rs.getString(3),
                rs.getObject(4, LocalDateTime.class).toInstant(ZoneOffset.UTC)),
                id.toString(), campaign.toString(), owner.toString()).stream().findFirst()
                .orElseThrow(() -> ApplicationException.notFound("Image"));
    }

    public void attach(UUID id) {
        if (db.update("UPDATE milestone_image SET state='ATTACHED' WHERE id=? AND state='TEMP'",
                id.toString()) != 1) throw new ApplicationException(ErrorCode.CONCURRENT_MODIFICATION);
    }

    public void retire(UUID id) {
        db.update("UPDATE milestone_image SET state='RETIRED', expires_at=UTC_TIMESTAMP(6) WHERE id=?", id.toString());
    }

    public byte[] read(UUID milestone, UUID image) {
        try {
            return db.query("""
                    SELECT i.content FROM milestone_image i JOIN campaign_milestones m
                    ON m.image_id=i.id AND m.campaign_id=i.campaign_id
                    WHERE m.id=? AND i.id=? AND i.state='ATTACHED'
                    """, (rs,n) -> rs.getBytes(1), milestone.toString(), image.toString()).stream()
                    .findFirst().orElseThrow(() -> ApplicationException.notFound("Image"));
        } catch (DataAccessResourceFailureException e) {
            throw new ApplicationException(ErrorCode.IMAGE_UNAVAILABLE);
        }
    }

    public UUID replay(UUID campaign, UUID owner, String operation, String key, byte[] fingerprint) {
        if (key == null) return null;
        if (!key.matches("[!-~]{1,100}")) throw new ApplicationException(ErrorCode.INVALID_REQUEST);
        return db.query("""
                SELECT result_id,fingerprint FROM milestone_operation
                WHERE campaign_id=? AND owner_id=? AND operation_type=? AND request_key=?
                """, (rs, n) -> {
            if (!MessageDigest.isEqual(fingerprint, rs.getBytes(2)))
                throw new ApplicationException(ErrorCode.DUPLICATE_OPERATION);
            return UUID.fromString(rs.getString(1));
        }, campaign.toString(), owner.toString(), operation, key).stream().findFirst().orElse(null);
    }

    public void remember(UUID campaign, UUID owner, String operation, String key, byte[] fingerprint, UUID result) {
        if (key != null) db.update("""
                INSERT INTO milestone_operation (campaign_id,owner_id,operation_type,request_key,fingerprint,result_id,created_at)
                VALUES (?,?,?,?,?,?,UTC_TIMESTAMP(6))
                """, campaign.toString(), owner.toString(), operation, key, fingerprint, result.toString());
    }

    public int purge() {
        db.update("DELETE FROM milestone_operation WHERE created_at < UTC_TIMESTAMP(6) - INTERVAL 24 HOUR LIMIT 500");
        return db.update("""
                DELETE FROM milestone_image WHERE state IN ('TEMP','RETIRED') AND expires_at<=UTC_TIMESTAMP(6)
                AND NOT EXISTS (SELECT 1 FROM campaign_milestones m WHERE m.image_id=milestone_image.id)
                LIMIT 50
                """);
    }
}
