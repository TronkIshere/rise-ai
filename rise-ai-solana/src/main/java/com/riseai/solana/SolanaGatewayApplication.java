package com.riseai.solana;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@ConfigurationPropertiesScan
@EnableScheduling
public class SolanaGatewayApplication {

    public static void main(String[] args) {
        SpringApplication.run(SolanaGatewayApplication.class, args);
    }
}
