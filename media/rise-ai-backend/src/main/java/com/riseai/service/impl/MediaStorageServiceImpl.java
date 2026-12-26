package com.riseai.service.impl;

import com.riseai.configuration.MediaProperties;
import com.riseai.dto.response.MediaUploadResponse;
import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import com.riseai.service.MediaStorageService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.Resource;
import org.springframework.core.io.UrlResource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.net.MalformedURLException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;
import java.util.regex.Pattern;

@Slf4j
@Service
public class MediaStorageServiceImpl implements MediaStorageService {
    private static final long MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MiB
    private static final Pattern SAFE_FILENAME = Pattern.compile("^[a-fA-F0-9\\-]+\\.(jpg|jpeg|png)$");

    private final Path rootLocation;

    public MediaStorageServiceImpl(MediaProperties properties) {
        this.rootLocation = Paths.get(properties.uploadDir()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.rootLocation);
        } catch (IOException e) {
            log.error("Could not initialize media storage location at: {}", this.rootLocation, e);
        }
    }

    @Override
    public MediaUploadResponse storeCoverImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "File must not be empty");
        }
        if (file.getSize() > MAX_FILE_SIZE) {
            throw new ApplicationException(ErrorCode.REQUEST_TOO_LARGE, "Cover image must not exceed 5 MiB");
        }

        byte[] header = new byte[8];
        try (InputStream is = file.getInputStream()) {
            int read = is.read(header);
            if (read < 8) {
                throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Invalid image file header");
            }
        } catch (IOException e) {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Could not inspect image file header");
        }

        String ext;
        String mimeType;
        if (isJpeg(header)) {
            ext = ".jpg";
            mimeType = "image/jpeg";
        } else if (isPng(header)) {
            ext = ".png";
            mimeType = "image/png";
        } else {
            throw new ApplicationException(ErrorCode.VALIDATION_FAILED, "Only JPEG and PNG images are supported");
        }

        String originalFilename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "cover" + ext;
        String storedFilename = UUID.randomUUID() + ext;
        Path destination = this.rootLocation.resolve(storedFilename).normalize();

        if (!destination.startsWith(this.rootLocation)) {
            throw new ApplicationException(ErrorCode.INVALID_REQUEST, "Cannot store file outside current directory");
        }

        try {
            Files.createDirectories(this.rootLocation);
            try (InputStream is = file.getInputStream()) {
                Files.copy(is, destination, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException e) {
            log.error("Failed to store media file: {}", storedFilename, e);
            throw new ApplicationException(ErrorCode.INTERNAL_ERROR, "Failed to store media file");
        }

        String publicUrl = "/api/v1/media/covers/" + storedFilename;
        return new MediaUploadResponse(publicUrl, storedFilename, originalFilename, file.getSize(), mimeType);
    }

    @Override
    public Resource loadAsResource(String filename) {
        if (filename == null || !SAFE_FILENAME.matcher(filename).matches()) {
            throw new ApplicationException(ErrorCode.RESOURCE_NOT_FOUND, "Media file not found");
        }
        try {
            Path file = this.rootLocation.resolve(filename).normalize();
            if (!file.startsWith(this.rootLocation)) {
                throw new ApplicationException(ErrorCode.RESOURCE_NOT_FOUND, "Media file not found");
            }
            Resource resource = new UrlResource(file.toUri());
            if (resource.exists() && resource.isReadable()) {
                return resource;
            }
            throw new ApplicationException(ErrorCode.RESOURCE_NOT_FOUND, "Media file not found");
        } catch (MalformedURLException e) {
            throw new ApplicationException(ErrorCode.RESOURCE_NOT_FOUND, "Media file not found");
        }
    }

    private boolean isJpeg(byte[] b) {
        return (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF;
    }

    private boolean isPng(byte[] b) {
        return (b[0] & 0xFF) == 0x89 && (b[1] & 0xFF) == 0x50 && (b[2] & 0xFF) == 0x4E && (b[3] & 0xFF) == 0x47
                && (b[4] & 0xFF) == 0x0D && (b[5] & 0xFF) == 0x0A && (b[6] & 0xFF) == 0x1A && (b[7] & 0xFF) == 0x0A;
    }
}
