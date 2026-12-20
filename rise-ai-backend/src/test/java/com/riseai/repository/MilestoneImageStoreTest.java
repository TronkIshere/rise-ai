package com.riseai.repository;

import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.jdbc.core.JdbcTemplate;

import java.time.Instant;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MilestoneImageStoreTest {
    @Test
    void writeFailureIsReportedAsUnavailable() {
        var store = new MilestoneImageStore(new JdbcTemplate() {
            @Override
            public int update(String sql, Object... args) {
                throw new DataAccessResourceFailureException("simulated storage outage");
            }
        });
        var image = new MilestoneImageStore.Image(UUID.randomUUID(), 32, 20, "TEMP", Instant.now());
        assertThatThrownBy(() -> store.insert(UUID.randomUUID(), UUID.randomUUID(), image, new byte[20]))
                .isInstanceOf(ApplicationException.class)
                .hasMessage(ErrorCode.IMAGE_UNAVAILABLE.getMessage());
    }
}
