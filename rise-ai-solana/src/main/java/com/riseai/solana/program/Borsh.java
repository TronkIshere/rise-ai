package com.riseai.solana.program;

import org.p2p.solanaj.core.PublicKey;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.UUID;

/** The part of Borsh that the program's instructions and accounts use. Amounts stay below 2^63, far above any VND total. */
final class Borsh {

    private Borsh() {
    }

    static byte[] uuid(UUID id) {
        return ByteBuffer.allocate(16).putLong(id.getMostSignificantBits()).putLong(id.getLeastSignificantBits()).array();
    }

    static final class Writer {
        private final ByteArrayOutputStream out = new ByteArrayOutputStream();

        Writer bytes(byte[] value) {
            out.writeBytes(value);
            return this;
        }

        Writer uuid(UUID value) {
            return bytes(Borsh.uuid(value));
        }

        Writer key(PublicKey value) {
            return bytes(value.toByteArray());
        }

        Writer u8(int value) {
            out.write(value);
            return this;
        }

        Writer bool(boolean value) {
            return u8(value ? 1 : 0);
        }

        Writer length(int value) {
            return bytes(ByteBuffer.allocate(4).order(ByteOrder.LITTLE_ENDIAN).putInt(value).array());
        }

        Writer i64(long value) {
            return bytes(ByteBuffer.allocate(8).order(ByteOrder.LITTLE_ENDIAN).putLong(value).array());
        }

        byte[] toBytes() {
            return out.toByteArray();
        }
    }

    static final class Reader {
        private final ByteBuffer in;

        Reader(byte[] data, int offset) {
            this.in = ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN).position(offset);
        }

        byte[] bytes(int length) {
            byte[] value = new byte[length];
            in.get(value);
            return value;
        }

        UUID uuid() {
            ByteBuffer value = ByteBuffer.wrap(bytes(16));
            return new UUID(value.getLong(), value.getLong());
        }

        PublicKey key() {
            return new PublicKey(bytes(32));
        }

        int u8() {
            return in.get() & 0xff;
        }

        boolean bool() {
            return in.get() != 0;
        }

        int u16() {
            return in.getShort() & 0xffff;
        }

        int length() {
            return in.getInt();
        }

        long i64() {
            return in.getLong();
        }
    }
}
