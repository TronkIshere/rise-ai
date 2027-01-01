package com.riseai.solana.program;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.riseai.solana.config.SolanaProperties;
import com.riseai.solana.program.ProgramAccounts.Config;
import com.riseai.solana.rpc.SolanaRpc;
import com.riseai.solana.rpc.SolanaRpc.ChainAccount;
import com.riseai.solana.signer.PlatformSigners;
import com.riseai.solana.signer.SignerRole;
import org.p2p.solanaj.core.PublicKey;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.file.Path;

/** The deployed program. Startup fails unless the chain agrees with the manifest and the configured signers hold their roles. */
@Component
public class EscrowProgram {

    private final DeploymentManifest manifest;
    private final ProgramAddresses addresses;
    private final ProgramInstructions instructions;
    private final ProgramAccounts accounts;

    public EscrowProgram(SolanaProperties properties, SolanaRpc rpc, ProgramIdl idl, PlatformSigners signers, ObjectMapper json) {
        this.manifest = load(properties, json);
        this.addresses = new ProgramAddresses(new PublicKey(manifest.programId()), new PublicKey(manifest.mint()));
        this.instructions = new ProgramInstructions(idl, addresses);
        this.accounts = new ProgramAccounts(rpc, idl, addresses);
        verify(rpc, signers);
    }

    public DeploymentManifest manifest() {
        return manifest;
    }

    public ProgramAddresses addresses() {
        return addresses;
    }

    public ProgramInstructions instructions() {
        return instructions;
    }

    public ProgramAccounts accounts() {
        return accounts;
    }

    public Config config() {
        return accounts.config().orElseThrow(() -> new IllegalStateException("The escrow program is not initialized"));
    }

    private static DeploymentManifest load(SolanaProperties properties, ObjectMapper json) {
        DeploymentManifest manifest;
        try {
            manifest = json.readValue(Path.of(properties.deploymentManifest()).toFile(), DeploymentManifest.class);
        } catch (IOException e) {
            throw new IllegalStateException("The deployment manifest " + properties.deploymentManifest() + " cannot be read", e);
        }
        if (manifest.cluster() != properties.cluster()) {
            throw new IllegalStateException("The deployment manifest is for " + manifest.cluster() + ", not " + properties.cluster());
        }
        return manifest;
    }

    private void verify(SolanaRpc rpc, PlatformSigners signers) {
        ChainAccount program = rpc.accounts(addresses.programId()).get(0);
        if (program == null || !program.executable()) {
            throw new IllegalStateException("No program is deployed at " + manifest.programId());
        }
        Config config = config();
        if (!config.mint().equals(addresses.mint())) {
            throw new IllegalStateException("The program uses another mint than the deployment manifest");
        }
        if (signers.available() && !(signers.get(SignerRole.OPERATOR).getPublicKey().equals(config.operator())
                && signers.get(SignerRole.APPROVER).getPublicKey().equals(config.approver()))) {
            throw new IllegalStateException("The configured keypairs do not hold the on-chain operator and approver roles");
        }
    }
}
