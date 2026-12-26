package com.riseai.service;

import com.riseai.configuration.MediaProperties;
import com.riseai.dto.response.MediaUploadResponse;
import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import com.riseai.service.impl.MediaStorageServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.Resource;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.util.unit.DataSize;

import java.io.IOException;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class MediaStorageServiceTest {
    @TempDir
    Path tempDir;

    private MediaStorageService mediaStorageService;

    @BeforeEach
    void setUp() {
        MediaProperties props = new MediaProperties(tempDir.toString(), DataSize.ofMegabytes(5));
        mediaStorageService = new MediaStorageServiceImpl(props);
    }

    private static byte[] validJpeg() {
        return new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46};
    }

    private static byte[] validPng() {
        return new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13};
    }

    @Test
    void storesValidJpegSuccessfully() {
        MockMultipartFile file = new MockMultipartFile("file", "test.jpg", "image/jpeg", validJpeg());
        MediaUploadResponse response = mediaStorageService.storeCoverImage(file);

        assertThat(response.url()).startsWith("/api/v1/media/covers/");
        assertThat(response.url()).endsWith(".jpg");
        assertThat(response.mimeType()).isEqualTo("image/jpeg");
        assertThat(response.originalFilename()).isEqualTo("test.jpg");

        Resource resource = mediaStorageService.loadAsResource(response.filename());
        assertThat(resource.exists()).isTrue();
        assertThat(resource.isReadable()).isTrue();
    }

    @Test
    void storesValidPngSuccessfully() {
        MockMultipartFile file = new MockMultipartFile("file", "photo.png", "image/png", validPng());
        MediaUploadResponse response = mediaStorageService.storeCoverImage(file);

        assertThat(response.url()).startsWith("/api/v1/media/covers/");
        assertThat(response.url()).endsWith(".png");
        assertThat(response.mimeType()).isEqualTo("image/png");

        Resource resource = mediaStorageService.loadAsResource(response.filename());
        assertThat(resource.exists()).isTrue();
    }

    @Test
    void rejectsEmptyFile() {
        MockMultipartFile file = new MockMultipartFile("file", "empty.jpg", "image/jpeg", new byte[0]);
        assertThatThrownBy(() -> mediaStorageService.storeCoverImage(file))
                .isInstanceOf(ApplicationException.class)
                .hasMessageContaining("empty");
    }

    @Test
    void rejectsDisguisedNonImageFile() {
        // Disguised exe/text file with .jpg extension
        byte[] fakeContent = "This is a plain text file pretending to be jpg".getBytes();
        MockMultipartFile file = new MockMultipartFile("file", "fake.jpg", "image/jpeg", fakeContent);

        assertThatThrownBy(() -> mediaStorageService.storeCoverImage(file))
                .isInstanceOf(ApplicationException.class)
                .hasMessageContaining("Only JPEG and PNG images are supported");
    }

    @Test
    void rejectsOversizedFileAbove5MiB() {
        byte[] oversized = new byte[5 * 1024 * 1024 + 1];
        System.arraycopy(validJpeg(), 0, oversized, 0, 10);
        MockMultipartFile file = new MockMultipartFile("file", "large.jpg", "image/jpeg", oversized);

        assertThatThrownBy(() -> mediaStorageService.storeCoverImage(file))
                .isInstanceOf(ApplicationException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.REQUEST_TOO_LARGE);
    }

    @Test
    void rejectsInvalidFilenameTraversal() {
        assertThatThrownBy(() -> mediaStorageService.loadAsResource("../secret.txt"))
                .isInstanceOf(ApplicationException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.RESOURCE_NOT_FOUND);
    }
}
