package com.riseai.solana.api;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.riseai.solana.cluster.SolanaCluster;
import com.riseai.solana.config.SolanaProperties;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;

class InternalApiKeyFilterTest {

    @ParameterizedTest
    @CsvSource(nullValues = "-", value = {
            "GET,  secret, -,      200",
            "POST, secret, secret, 200",
            "POST, secret, wrong,  401",
            "POST, secret, -,      401",
            "POST, '',     '',     401"})
    void onlyTheInternalKeyMayChangeTheChain(String method, String configured, String supplied, int expected) throws Exception {
        SolanaProperties properties = new SolanaProperties(SolanaCluster.DEVNET, null, null, null, null, configured);
        MockHttpServletRequest request = new MockHttpServletRequest(method, "/api/v1/solana/campaigns/1/actions/open/execute");
        if (supplied != null) {
            request.addHeader("X-Internal-Api-Key", supplied);
        }
        MockHttpServletResponse response = new MockHttpServletResponse();
        MockFilterChain chain = new MockFilterChain();
        new InternalApiKeyFilter(properties, new ObjectMapper().findAndRegisterModules()).doFilter(request, response, chain);
        assertThat(response.getStatus()).isEqualTo(expected);
        assertThat(chain.getRequest() != null).isEqualTo(expected == 200);
    }
}
