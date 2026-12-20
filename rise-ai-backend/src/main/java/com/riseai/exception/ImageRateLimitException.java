package com.riseai.exception;

public class ImageRateLimitException extends ApplicationException {
    public final int seconds;

    public ImageRateLimitException(int seconds) {
        super(ErrorCode.RATE_LIMITED);
        this.seconds = seconds;
    }
}
