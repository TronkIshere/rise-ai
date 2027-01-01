package com.riseai.solana.signer;

import com.riseai.solana.config.SolanaProperties;
import org.p2p.solanaj.core.Account;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.EnumMap;
import java.util.Map;

/** The operator and approver keypairs, read once from files outside the repository. Without them the gateway is read-only. */
@Component
public class PlatformSigners {

    private final Map<SignerRole, Account> accounts = new EnumMap<>(SignerRole.class);

    public PlatformSigners(SolanaProperties properties) {
        String operator = properties.signers().operatorKeypair();
        String approver = properties.signers().approverKeypair();
        if (operator.isBlank() && approver.isBlank()) {
            return;
        }
        if (operator.isBlank() || approver.isBlank()) {
            throw new IllegalStateException("Set both solana.signers keypairs, or neither for a read-only gateway");
        }
        accounts.put(SignerRole.OPERATOR, load(SignerRole.OPERATOR, operator));
        accounts.put(SignerRole.APPROVER, load(SignerRole.APPROVER, approver));
    }

    public boolean available() {
        return !accounts.isEmpty();
    }

    public Account get(SignerRole role) {
        return accounts.get(role);
    }

    /** The cause is dropped on purpose: a parser message can quote key material. */
    private static Account load(SignerRole role, String path) {
        try {
            return Account.fromJson(Files.readString(Path.of(path)));
        } catch (IOException | RuntimeException e) {
            throw new IllegalStateException("The " + role + " keypair file cannot be read as a Solana keypair");
        }
    }
}
