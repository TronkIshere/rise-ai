package com.riseai.avalanche.contract;

import com.riseai.avalanche.chain.ChainClient;
import com.riseai.avalanche.chain.ChainClientException;
import org.junit.jupiter.api.Test;
import org.web3j.crypto.Hash;

import java.math.BigInteger;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class DonorDisputeReadTest {
    private static final String ESCROW = "0x" + "12".repeat(20);
    private static final String CAMPAIGN = "0x" + "01".repeat(32);
    private static final String DONATION = "0x" + "02".repeat(32);
    private static final String MILESTONE = "0x" + "03".repeat(32);
    private static final BigInteger BLOCK = BigInteger.valueOf(99);

    @Test
    void readsDisputeAndExpiryFromTheSameBlock() {
        ChainClient chain = mock(ChainClient.class);
        when(chain.latestSnapshot()).thenReturn(new ChainClient.BlockSnapshot(BLOCK, 700_000));
        String calldata = CampaignCalls.getDonorDispute(CAMPAIGN, Hash.sha3(DONATION + MILESTONE.substring(2)));
        when(chain.callAtBlock(ESCROW, calldata, BLOCK)).thenReturn(new ChainClient.CallResult(false,
                "0x" + word(1) + word(1) + MILESTONE.substring(2) + DONATION.substring(2) + word(100)));
        when(chain.callAtBlock(ESCROW, CampaignCalls.donorDisputeMax(), BLOCK))
                .thenReturn(new ChainClient.CallResult(false, "0x" + word(604_800)));

        var state = new CampaignReader(chain, ESCROW).donorDispute(CAMPAIGN, DONATION, MILESTONE);
        assertThat(state).isEqualTo(new CampaignReader.DonorDispute(true, true, 100L, 604_900L, 700_000));
    }

    @Test
    void wrongPairCannotBeReportedAsTheRequestedDispute() {
        ChainClient chain = mock(ChainClient.class);
        when(chain.latestSnapshot()).thenReturn(new ChainClient.BlockSnapshot(BLOCK, 700_000));
        String calldata = CampaignCalls.getDonorDispute(CAMPAIGN, Hash.sha3(DONATION + MILESTONE.substring(2)));
        when(chain.callAtBlock(ESCROW, calldata, BLOCK)).thenReturn(new ChainClient.CallResult(false,
                "0x" + word(0) + word(1) + CAMPAIGN.substring(2) + DONATION.substring(2) + word(100)));
        assertThatThrownBy(() -> new CampaignReader(chain, ESCROW).donorDispute(CAMPAIGN, DONATION, MILESTONE))
                .isInstanceOf(ChainClientException.class);
    }

    private static String word(long value) {
        return "%064x".formatted(value);
    }
}
