package com.riseai.solana.api;

import com.riseai.solana.rpc.RpcException;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import java.time.Instant;

@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    private static ResponseEntity<ApiError> body(int status, String code, HttpServletRequest request) {
        return ResponseEntity.status(status).body(new ApiError(Instant.now(), status, code, request.getRequestURI()));
    }

    @ExceptionHandler(ApiException.class)
    ResponseEntity<ApiError> api(ApiException e, HttpServletRequest request) {
        return body(e.status(), e.code(), request);
    }

    /** IllegalArgumentException covers an instruction that cannot be built, such as one above the transaction size limit. */
    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class, IllegalArgumentException.class})
    ResponseEntity<ApiError> invalid(Exception e, HttpServletRequest request) {
        return body(400, "INVALID_REQUEST", request);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    ResponseEntity<ApiError> notFound(NoResourceFoundException e, HttpServletRequest request) {
        return body(404, "NOT_FOUND", request);
    }

    @ExceptionHandler(RpcException.class)
    ResponseEntity<ApiError> chain(RpcException e, HttpServletRequest request) {
        log.warn("Chain unavailable: {}", e.getMessage());
        return body(502, "CHAIN_UNAVAILABLE", request);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiError> other(Exception e, HttpServletRequest request) {
        log.error("Unexpected failure", e);
        return body(500, "INTERNAL_ERROR", request);
    }
}
