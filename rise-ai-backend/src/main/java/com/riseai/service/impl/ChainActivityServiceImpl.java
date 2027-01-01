package com.riseai.service.impl;

import com.riseai.client.SolanaActivityClient;
import com.riseai.client.SolanaActivityClient.ProgramTransaction;
import com.riseai.client.SolanaGatewayClient.DeploymentInfo;
import com.riseai.configuration.SolanaEscrowProperties;
import com.riseai.dto.response.ChainActivityResponse;
import com.riseai.repository.ChainAnchorRepository;
import com.riseai.repository.ChainCommandRepository;
import com.riseai.service.ChainActivityService;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Checks the escrow program's activity, as a public Solana RPC reports it, against the platform's own records. A successful transaction
 * signed by a platform key that the backend never recorded is reported as UNRECORDED for review; it is a pattern, not a finding of
 * wrongdoing. Advisory and read-only: it never changes a record, a status or a release.
 */
@Service
public class ChainActivityServiceImpl implements ChainActivityService {
    /** A public RPC answers one transaction per call and limits the rate. */
    private static final int PAGE_SIZE = 10;
    private static final Duration FIRST_PAGE_CACHE = Duration.ofSeconds(30);

    private final SolanaActivityClient activityClient;
    private final GatewayDeploymentCache deployments;
    private final ChainCommandRepository commands;
    private final ChainAnchorRepository anchors;
    private final SolanaEscrowProperties properties;
    private volatile CachedPage firstPage;

    private record CachedPage(String programId, SolanaActivityClient.Page page, Instant fetchedAt) {
    }

    public ChainActivityServiceImpl(ObjectProvider<SolanaActivityClient> activityClient, GatewayDeploymentCache deployments,
                                    ChainCommandRepository commands, ChainAnchorRepository anchors, SolanaEscrowProperties properties) {
        this.activityClient = activityClient.getIfAvailable();
        this.deployments = deployments;
        this.commands = commands;
        this.anchors = anchors;
        this.properties = properties;
    }

    @Transactional(readOnly = true)
    @Override
    public ChainActivityResponse activity(String pageToken) {
        if (activityClient == null) {
            return ChainActivityResponse.offChain();
        }
        DeploymentInfo deployment = deployments.get();
        if (deployment == null || deployment.programId() == null) {
            return ChainActivityResponse.unavailable(null);
        }
        SolanaActivityClient.Page page;
        try {
            page = page(deployment.programId(), pageToken);
        } catch (RuntimeException ex) {
            return ChainActivityResponse.unavailable(deployment.programId());
        }
        Set<String> signatures = page.transactions().stream().map(ProgramTransaction::signature).collect(Collectors.toSet());
        Set<String> recorded = new HashSet<>();
        if (!signatures.isEmpty()) {
            recorded.addAll(commands.findRecordedTxHashes(signatures));
            recorded.addAll(anchors.findRecordedTxHashes(signatures));
        }
        List<ChainActivityResponse.Item> items = new ArrayList<>();
        long unrecorded = 0;
        for (ProgramTransaction tx : page.transactions()) {
            String signer = signer(tx.feePayer(), deployment);
            String check;
            if (!tx.success()) {
                check = "REVERTED";
            } else if (!"PLATFORM".equals(signer)) {
                check = "INDEPENDENT";
            } else if (recorded.contains(tx.signature())) {
                check = "RECORDED";
            } else {
                check = "UNRECORDED";
                unrecorded++;
            }
            items.add(new ChainActivityResponse.Item(tx.signature(), tx.method() == null ? "unknown" : tx.method(), signer, tx.feePayer(),
                    Instant.ofEpochSecond(tx.blockTime()), tx.slot(), tx.success(), check, toBeneficiary(tx, deployment.mint()),
                    properties.explorerTx(tx.signature())));
        }
        return new ChainActivityResponse(true, true, "PUBLIC_SOLANA_RPC", deployment.programId(), items, page.nextPageToken(), unrecorded);
    }

    private SolanaActivityClient.Page page(String programId, String pageToken) {
        if (pageToken != null) {
            return activityClient.transactions(programId, PAGE_SIZE, pageToken);
        }
        CachedPage cached = firstPage;
        if (cached != null && cached.programId().equals(programId) && cached.fetchedAt().plus(FIRST_PAGE_CACHE).isAfter(Instant.now())) {
            return cached.page();
        }
        SolanaActivityClient.Page page = activityClient.transactions(programId, PAGE_SIZE, null);
        firstPage = new CachedPage(programId, page, Instant.now());
        return page;
    }

    private String signer(String feePayer, DeploymentInfo deployment) {
        if (feePayer == null) {
            return "OTHER";
        }
        if (feePayer.equals(deployment.operator()) || feePayer.equals(deployment.approver())) {
            return "PLATFORM";
        }
        if (feePayer.equals(deployment.guardian())) {
            return "GUARDIAN";
        }
        if (feePayer.equals(deployment.coSigner())) {
            return "CO_SIGNER";
        }
        return feePayer.equals(properties.beneficiaryAddress()) ? "BENEFICIARY" : "OTHER";
    }

    private BigDecimal toBeneficiary(ProgramTransaction tx, String mint) {
        long received = tx.tokenChanges().stream().filter(change -> change.owner().equals(properties.beneficiaryAddress()) && change.mint().equals(mint))
                .mapToLong(SolanaActivityClient.TokenChange::amount).sum();
        return received <= 0 ? null : BigDecimal.valueOf(received, 2);
    }
}
