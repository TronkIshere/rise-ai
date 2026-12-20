package com.riseai.repository;

import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import com.riseai.exception.ImageRateLimitException;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
@RequiredArgsConstructor
public class ImageQuota {
    private final JdbcTemplate db;

    public void lockOwner(UUID owner) {
        db.queryForObject("SELECT id FROM users WHERE id=? FOR UPDATE", String.class, owner.toString());
    }

    // Called in the same READ_COMMITTED transaction as the image write.
    public void reserve(UUID owner, int size) {
        lockOwner(owner);
        String user = owner.toString();
        boolean allowed = Boolean.TRUE.equals(db.queryForObject("""
                SELECT COUNT(*) < 100 AND COALESCE(SUM(byte_count),0) + ? <= 104857600 FROM (
                    SELECT byte_count FROM milestone_image WHERE owner_id=?
                    UNION ALL SELECT byte_count FROM campaign_media WHERE owner_id=? AND source='UPLOAD'
                ) stored_images
                """, Boolean.class, size, user, user));
        if (!allowed) throw new ApplicationException(ErrorCode.IMAGE_QUOTA_EXCEEDED);
        Integer wait = db.queryForObject("""
                SELECT IF(COUNT(*)<10,0,CEIL(TIMESTAMPDIFF(MICROSECOND,UTC_TIMESTAMP(6),
                    MIN(written_at) + INTERVAL 60 SECOND)/1000000))
                FROM image_write_window WHERE owner_id=? AND written_at>UTC_TIMESTAMP(6)-INTERVAL 60 SECOND
                """, Integer.class, user);
        if (wait != null && wait > 0) throw new ImageRateLimitException(wait);
        db.update("INSERT INTO image_write_window VALUES (?,UTC_TIMESTAMP(6))", user);
    }
}
