package com.riseai.configuration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.unit.DataSize;

@ConfigurationProperties(prefix = "rise.media")
public record MediaProperties(String uploadDir, DataSize maxFileSize) {
    public MediaProperties {
        uploadDir = uploadDir == null || uploadDir.isBlank() ? "./data/media/covers" : uploadDir;
        maxFileSize = maxFileSize == null || maxFileSize.toBytes() < 1 ? DataSize.ofMegabytes(5) : maxFileSize;
    }
}
