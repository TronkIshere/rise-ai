package com.riseai.solana.rpc;

/** No usable answer from the chain. It says nothing about whether a transaction landed. */
public class RpcException extends RuntimeException {

    public RpcException(String message) {
        super(message);
    }
}
