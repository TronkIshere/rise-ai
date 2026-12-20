package com.riseai.util;

import com.riseai.exception.ApplicationException;
import com.riseai.exception.ErrorCode;
import org.junit.jupiter.api.Test;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.*;

class MilestoneImageCodecTest {
    private final MilestoneImageCodec codec = new MilestoneImageCodec();

    private byte[] sample(String format) throws Exception {
        var out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(32, 20, BufferedImage.TYPE_INT_RGB), format, out);
        return out.toByteArray();
    }

    @Test
    void allThreeFormatsProduceWebp() throws Exception {
        for (String type : new String[]{"jpeg", "png"}) {
            var result = codec.encode(sample(type), "image/" + type);
            assertThat(new String(result.bytes(), 8, 4, StandardCharsets.US_ASCII)).isEqualTo("WEBP");
            var decoded = codec.encode(result.bytes(), "image/webp");
            assertThat(decoded.width()).isEqualTo(32);
            assertThat(decoded.height()).isEqualTo(20);
        }
    }

    @Test
    void alphaSurvivesPngAndWebp() throws Exception {
        var image = new BufferedImage(32, 20, BufferedImage.TYPE_INT_ARGB);
        image.setRGB(0, 0, 0x80FFFFFF);
        var out = new ByteArrayOutputStream();
        ImageIO.write(image, "png", out);
        byte[] first = codec.encode(out.toByteArray(), "image/png").bytes();
        byte[] second = codec.encode(first, "image/webp").bytes();
        byte[] rgba = new byte[32 * 20 * 4];
        assertThat(MilestoneImageCodec.WebP.API.WebPDecodeRGBAInto(second, second.length, rgba, rgba.length, 128)).isNotNull();
        assertThat(rgba[3] & 255).isEqualTo(128);
        assertThat(rgba[7]).isZero();
    }

    @Test
    void wrongTypeCorruptAndOversize() throws Exception {
        assertThatThrownBy(() -> codec.encode(sample("png"), "image/jpeg"))
                .isInstanceOf(ApplicationException.class).hasMessage(ErrorCode.UNSUPPORTED_IMAGE.getMessage());
        assertThatThrownBy(() -> codec.encode(new byte[10], "image/jpeg"))
                .hasMessage(ErrorCode.INVALID_IMAGE.getMessage());
        assertThatThrownBy(() -> codec.encode(new byte[5242881], "image/png"))
                .hasMessage(ErrorCode.REQUEST_TOO_LARGE.getMessage());
        byte[] huge = sample("png");
        ByteBuffer.wrap(huge).putInt(16, 5000).putInt(20, 5000);
        assertThatThrownBy(() -> codec.encode(huge, "image/png")).hasMessage(ErrorCode.INVALID_IMAGE.getMessage());
    }

    @Test
    void animationChunksAreRejected() throws Exception {
        byte[] png = sample("png");
        ByteBuffer.wrap(png).putInt(37, 0x6163544c);
        assertThatThrownBy(() -> codec.encode(png, "image/png")).hasMessage(ErrorCode.UNSUPPORTED_IMAGE.getMessage());
        byte[] webp = codec.encode(sample("jpeg"), "image/jpeg").bytes();
        ByteBuffer.wrap(webp).putInt(12, 0x414e494d);
        assertThatThrownBy(() -> codec.encode(webp, "image/webp")).hasMessage(ErrorCode.UNSUPPORTED_IMAGE.getMessage());
    }
}
