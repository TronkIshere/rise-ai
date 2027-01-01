package com.riseai.solana.program;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/** The interface `anchor build` generated for the program: instruction and account discriminators, and error names. */
@Component
public class ProgramIdl {

    private final Map<String, byte[]> instructions;
    private final Map<String, byte[]> accounts;
    private final Map<Integer, String> errors = new HashMap<>();

    public ProgramIdl(ObjectMapper json) {
        JsonNode idl;
        try (InputStream in = ProgramIdl.class.getResourceAsStream("/campaign_escrow.json")) {
            idl = json.readTree(in);
        } catch (IOException e) {
            throw new IllegalStateException("The program IDL cannot be read", e);
        }
        this.instructions = discriminators(idl.path("instructions"));
        this.accounts = discriminators(idl.path("accounts"));
        idl.path("errors").forEach(error -> errors.put(error.path("code").asInt(), error.path("name").asText()));
    }

    byte[] instruction(String name) {
        return require(instructions, name);
    }

    byte[] account(String name) {
        return require(accounts, name);
    }

    public String errorName(int code) {
        return errors.getOrDefault(code, "ProgramError" + code);
    }

    private static byte[] require(Map<String, byte[]> discriminators, String name) {
        byte[] discriminator = discriminators.get(name);
        if (discriminator == null) {
            throw new IllegalStateException(name + " is not in the program IDL");
        }
        return discriminator;
    }

    private static Map<String, byte[]> discriminators(JsonNode definitions) {
        Map<String, byte[]> result = new HashMap<>();
        for (JsonNode definition : definitions) {
            byte[] discriminator = new byte[8];
            for (int i = 0; i < discriminator.length; i++) {
                discriminator[i] = (byte) definition.path("discriminator").path(i).asInt();
            }
            result.put(definition.path("name").asText(), discriminator);
        }
        return result;
    }
}
