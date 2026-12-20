package com.riseai.repository;

import com.riseai.dto.response.CampaignMedia;
import com.riseai.dto.response.CampaignMedia.Item;
import com.riseai.dto.response.CampaignMedia.Source;
import com.riseai.dto.response.CampaignMedia.Upload;
import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.*;

@Repository
@RequiredArgsConstructor
public class CampaignMediaStore {
    private final JdbcTemplate db;

    public UUID replay(UUID owner, String operation, String key, byte[] hash) {
        if (key == null) return null;
        if (!key.matches("[!-~]{1,100}")) throw new ApplicationException(ErrorCode.INVALID_REQUEST);
        return db.query("""
                SELECT result_id,fingerprint FROM campaign_media_operation
                WHERE owner_id=? AND operation_type=? AND request_key=?
                """, (rs,n) -> {
            if (!MessageDigest.isEqual(hash,rs.getBytes(2))) throw new ApplicationException(ErrorCode.DUPLICATE_OPERATION);
            return UUID.fromString(rs.getString(1));
        },owner.toString(),operation,key).stream().findFirst().orElse(null);
    }

    public void remember(UUID owner, String operation, String key, byte[] hash, UUID id) {
        if (key != null) db.update("""
                INSERT INTO campaign_media_operation(owner_id,operation_type,request_key,fingerprint,result_id,created_at)
                VALUES (?,?,?,?,?,UTC_TIMESTAMP(6))
                """,owner.toString(),operation,key,hash,id.toString());
    }

    public void insert(UUID owner, UUID campaign, Upload upload, byte[] bytes) {
        db.update("""
                INSERT INTO campaign_media(id,owner_id,campaign_id,source,state,width,height,byte_count,content,expires_at)
                VALUES (?,?,?,'UPLOAD','TEMP',?,?,?,?,?)
                """,upload.uploadId().toString(),owner.toString(),Objects.toString(campaign,null),
                upload.width(),upload.height(),bytes.length,bytes,LocalDateTime.ofInstant(upload.expiresAt(),ZoneOffset.UTC));
    }

    public Upload previous(UUID owner, UUID id) {
        return db.query("""
                SELECT expires_at,width,height,byte_count FROM campaign_media
                WHERE id=? AND owner_id=? AND state<>'RETIRED' AND expires_at>UTC_TIMESTAMP(6) FOR UPDATE
                """,(rs,n) -> new Upload(id,rs.getObject(1,LocalDateTime.class).toInstant(ZoneOffset.UTC),
                rs.getInt(2),rs.getInt(3),rs.getInt(4)),id.toString(),owner.toString()).stream()
                .findFirst().orElseThrow(() -> new ApplicationException(ErrorCode.IMAGE_EXPIRED));
    }

    public void cancel(UUID owner, UUID id) {
        String state = db.query("SELECT state FROM campaign_media WHERE id=? AND owner_id=? AND source='UPLOAD' FOR UPDATE",
                (rs,n) -> rs.getString(1),id.toString(),owner.toString()).stream().findFirst()
                .orElseThrow(() -> ApplicationException.notFound("Upload"));
        if (!state.equals("TEMP")) throw new ApplicationException(ErrorCode.CONCURRENT_MODIFICATION);
        db.update("DELETE FROM campaign_media WHERE id=? AND state='TEMP' AND slot IS NULL",id.toString());
    }

    public byte[] read(UUID campaign, UUID id) {
        return db.query("""
                SELECT content FROM campaign_media WHERE campaign_id=? AND id=? AND source='UPLOAD'
                AND state='ATTACHED' AND slot IS NOT NULL
                """,(rs,n) -> rs.getBytes(1),campaign.toString(),id.toString()).stream()
                .findFirst().orElseThrow(() -> ApplicationException.notFound("Image"));
    }

    // A single projection per page. No LONGBLOB in campaign queries.
    public Map<UUID, CampaignMedia> fetch(Collection<UUID> ids, boolean detail) {
        Map<UUID,CampaignMedia> result = new HashMap<>();
        for (UUID id : ids) result.put(id,new CampaignMedia(null,detail ? new ArrayList<>() : null));
        new NamedParameterJdbcTemplate(db).query("""
                SELECT campaign_id,slot,id,source,width,height,legacy_url FROM campaign_media
                WHERE campaign_id IN (:ids) AND state='ATTACHED'
                """ + (detail ? " ORDER BY slot" : " AND slot=0"),
                Map.of("ids",ids.stream().map(UUID::toString).toList()),rs -> {
                    UUID campaign = UUID.fromString(rs.getString(1));
                    var item = new Item(UUID.fromString(rs.getString(3)),Source.valueOf(rs.getString(4)),
                            rs.getObject(5,Integer.class),rs.getObject(6,Integer.class),rs.getString(7));
                    var gallery = result.get(campaign).gallery();
                    if (rs.getInt(2)==0) result.put(campaign,new CampaignMedia(item,gallery));
                    else gallery.add(item);
                });
        return result;
    }

    public void release(UUID campaign) {
        db.update("""
                UPDATE campaign_media SET state='RETIRED',slot=NULL
                WHERE campaign_id=? AND state='ATTACHED'
                """,campaign.toString());
    }

    public void place(UUID owner, UUID campaign, UUID id, int slot, boolean upload, boolean creating) {
        String target = campaign.toString();
        if (upload) {
            boolean expired = db.query("""
                    SELECT expires_at<=UTC_TIMESTAMP(6) FROM campaign_media
                    WHERE id=? AND owner_id=? AND campaign_id <=> ? AND state='TEMP' FOR UPDATE
                    """,(rs,n) -> rs.getBoolean(1),id.toString(),owner.toString(),creating ? null : target)
                    .stream().findFirst().orElseThrow(() -> ApplicationException.notFound("Upload"));
            if (expired) throw new ApplicationException(ErrorCode.IMAGE_EXPIRED);
        }
        if (db.update("""
                UPDATE campaign_media SET state='ATTACHED',slot=?,campaign_id=?
                WHERE id=? AND owner_id=? AND state=? AND campaign_id <=> ?
                """,slot,target,id.toString(),owner.toString(),upload ? "TEMP" : "RETIRED",
                upload && creating ? null : target)!=1) throw new ApplicationException(ErrorCode.CONCURRENT_MODIFICATION);
    }

    public void legacy(UUID owner, UUID campaign, UUID id, int slot, String url) {
        db.update("""
                INSERT INTO campaign_media(id,owner_id,campaign_id,source,state,slot,legacy_url)
                VALUES (?,?,?,'LEGACY_URL','ATTACHED',?,?)
                """,id.toString(),owner.toString(),campaign.toString(),slot,url);
    }

    public int purge() {
        db.update("DELETE FROM image_write_window WHERE written_at<=UTC_TIMESTAMP(6)-INTERVAL 60 SECOND LIMIT 5000");
        db.update("DELETE FROM campaign_media_operation WHERE created_at<UTC_TIMESTAMP(6)-INTERVAL 24 HOUR LIMIT 500");
        return db.update("""
                DELETE FROM campaign_media WHERE slot IS NULL AND
                (state='RETIRED' OR (state='TEMP' AND expires_at<=UTC_TIMESTAMP(6))) LIMIT 50
                """);
    }
}
