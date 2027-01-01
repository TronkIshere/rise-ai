package com.riseai.dto.response;

/**
 * Which chain the escrow mirror runs on, for links and badges. onChain is false with the simulated engine; available is false when the
 * gateway cannot be reached, in which case only the explorer links are known. Addresses only: no keys, no signer details.
 * guardianAddress is the independent wallet that can hold releases on-chain; guardianHoldMaxSeconds is how long a hold lasts at most.
 * coSignerAddress is the second independent wallet, whose consent every release needs. rpcUrl is the public RPC that the independent
 * wallets' browsers send their transactions through. The explorer URLs are templates with {id}.
 */
public record ChainConfigResponse(boolean onChain, boolean available, String network, String programAddress, String mintAddress,
                                  String programVersion, Boolean paused, String beneficiaryAddress, String explorerTxUrl,
                                  String explorerAddressUrl, String guardianAddress, Long guardianHoldMaxSeconds, String coSignerAddress,
                                  String rpcUrl) {

    public static ChainConfigResponse offChain() {
        return new ChainConfigResponse(false, false, null, null, null, null, null, null, null, null, null, null, null, null);
    }
}
