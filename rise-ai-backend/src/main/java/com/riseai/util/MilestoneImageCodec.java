package com.riseai.util;

import com.drew.imaging.ImageMetadataReader;
import com.drew.metadata.exif.ExifIFD0Directory;
import com.riseai.exception.ApplicationException;
import com.sun.jna.Library;
import com.sun.jna.Native;
import com.sun.jna.Pointer;
import com.sun.jna.ptr.PointerByReference;
import org.springframework.stereotype.Component;

import javax.imageio.ImageIO;
import javax.imageio.stream.MemoryCacheImageInputStream;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.nio.ByteBuffer;
import java.util.concurrent.Semaphore;

import static com.riseai.exception.ErrorCode.*;

@Component
public class MilestoneImageCodec {
    public static final int LIMIT = 5 * 1024 * 1024;
    private final Semaphore slots = new Semaphore(1);

    public record Encoded(byte[] bytes, int width, int height) {}

    // libwebp on the 64-bit Linux runtime. No original metadata reaches the encoder.
    interface WebP extends Library {
        WebP API = Native.load("webp", WebP.class);
        int WebPGetInfo(byte[] data, long length, int[] width, int[] height);
        Pointer WebPDecodeRGBAInto(byte[] data, long length, byte[] rgba, long capacity, int stride);
        long WebPEncodeRGBA(byte[] rgba, int width, int height, int stride, float quality, PointerByReference output);
        void WebPFree(Pointer data);
    }

    public Encoded encode(byte[] input, String type) {
        if (input.length > LIMIT) throw new ApplicationException(REQUEST_TOO_LARGE);
        if (!slots.tryAcquire()) throw new com.riseai.exception.ImageRateLimitException(1);
        try {
            var header = ByteBuffer.wrap(input);
            if (input.length < 12) throw new ApplicationException(INVALID_IMAGE);
            boolean webp = header.getInt(0) == 0x52494646 && header.getInt(8) == 0x57454250;
            boolean png = header.getLong(0) == 0x89504e470d0a1a0aL;
            boolean jpeg = (header.getInt(0) >>> 8) == 0xffd8ff;
            if (!(webp && "image/webp".equals(type) || png && "image/png".equals(type)
                    || jpeg && "image/jpeg".equals(type))) throw new ApplicationException(UNSUPPORTED_IMAGE);
            if (png || webp) rejectAnimation(header, webp);
            if (jpeg && header.getShort(input.length - 2) != (short) 0xffd9) throw new ApplicationException(INVALID_IMAGE);

            int w, h;
            byte[] rgba;
            if (webp) {
                int[] width = new int[1], height = new int[1];
                if (WebP.API.WebPGetInfo(input, input.length, width, height) == 0)
                    throw new ApplicationException(INVALID_IMAGE);
                w = width[0];
                h = height[0];
                rgba = buffer(w, h);
                if (WebP.API.WebPDecodeRGBAInto(input, input.length, rgba, rgba.length, w * 4) == null)
                    throw new ApplicationException(INVALID_IMAGE);
            } else {
                try (var stream = new MemoryCacheImageInputStream(new ByteArrayInputStream(input))) {
                    var reader = ImageIO.getImageReadersByFormatName(png ? "PNG" : "JPEG").next();
                    try {
                        reader.setInput(stream, true, true);
                        w = reader.getWidth(0);
                        h = reader.getHeight(0);
                        rgba = buffer(w, h);
                        BufferedImage image = reader.read(0);
                        for (int y = 0, i = 0; y < h; y++) {
                            for (int x = 0; x < w; x++) {
                                int pixel = image.getRGB(x, y);
                                rgba[i++] = (byte) (pixel >> 16);
                                rgba[i++] = (byte) (pixel >> 8);
                                rgba[i++] = (byte) pixel;
                                rgba[i++] = (byte) (pixel >>> 24);
                            }
                        }
                    } finally {
                        reader.dispose();
                    }
                }
            }
            var exif = ImageMetadataReader.readMetadata(new ByteArrayInputStream(input))
                    .getFirstDirectoryOfType(ExifIFD0Directory.class);
            Integer orientation = exif == null ? null : exif.getInteger(ExifIFD0Directory.TAG_ORIENTATION);
            if (orientation != null && orientation >= 2 && orientation <= 8) {
                rgba = orient(rgba, w, h, orientation);
                if (orientation >= 5) { int swap = w; w = h; h = swap; }
            }
            var out = new PointerByReference();
            long length = WebP.API.WebPEncodeRGBA(rgba, w, h, w * 4, 85f, out);
            if (length <= 0) throw new ApplicationException(IMAGE_UNAVAILABLE);
            try {
                if (length > LIMIT) throw new ApplicationException(REQUEST_TOO_LARGE);
                return new Encoded(out.getValue().getByteArray(0, (int) length), w, h);
            } finally {
                WebP.API.WebPFree(out.getValue());
            }
        } catch (ApplicationException ex) {
            throw ex;
        } catch (LinkageError ex) {
            throw new ApplicationException(IMAGE_UNAVAILABLE);
        } catch (Exception ex) {
            throw new ApplicationException(INVALID_IMAGE);
        } finally {
            slots.release();
        }
    }

    private byte[] buffer(int w, int h) {
        if (w < 1 || h < 1 || w > 16383 || h > 16383 || (long) w * h > 20_000_000)
            throw new ApplicationException(INVALID_IMAGE);
        return new byte[w * h * 4];
    }

    private void rejectAnimation(ByteBuffer data, boolean webp) {
        int pos = webp ? 12 : 8;
        while (pos < data.limit()) {
            if (data.limit() - pos < 8) throw new ApplicationException(INVALID_IMAGE);
            int kind = data.getInt(webp ? pos : pos + 4);
            int length = webp ? Integer.reverseBytes(data.getInt(pos + 4)) : data.getInt(pos);
            if (length < 0 || length > data.limit() - pos - 8) throw new ApplicationException(INVALID_IMAGE);
            if (webp ? kind == 0x414e494d || kind == 0x414e4d46 : kind == 0x6163544c)
                throw new ApplicationException(UNSUPPORTED_IMAGE);
            pos += length + (webp ? 8 + (length & 1) : 12);
        }
        if (pos != data.limit()) throw new ApplicationException(INVALID_IMAGE);
    }

    private byte[] orient(byte[] src, int w, int h, int orientation) {
        byte[] dest = new byte[src.length];
        for (int y = 0; y < h; y++) {
            for (int x = 0; x < w; x++) {
                int dx = switch (orientation) { case 2, 3, 7, 8 -> w - x - 1; default -> x; };
                int dy = switch (orientation) { case 3, 4, 6, 7 -> h - y - 1; default -> y; };
                int index = orientation >= 5 ? dx * h + dy : dy * w + dx;
                System.arraycopy(src, 4 * (y * w + x), dest, 4 * index, 4);
            }
        }
        return dest;
    }
}
