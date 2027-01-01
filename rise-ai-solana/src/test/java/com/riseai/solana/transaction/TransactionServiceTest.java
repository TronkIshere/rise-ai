package com.riseai.solana.transaction;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.NullNode;
import com.riseai.solana.api.ApiException;
import com.riseai.solana.program.ProgramIdl;
import com.riseai.solana.rpc.RpcErrorException;
import com.riseai.solana.rpc.RpcException;
import com.riseai.solana.rpc.SolanaRpc;
import com.riseai.solana.rpc.SolanaRpc.Blockhash;
import com.riseai.solana.rpc.SolanaRpc.FinalizedBlock;
import com.riseai.solana.rpc.SolanaRpc.SignatureStatus;
import com.riseai.solana.rpc.SolanaRpc.SignatureStatuses;
import com.riseai.solana.signer.PlatformSigners;
import com.riseai.solana.signer.SignerRole;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.p2p.solanaj.core.Account;
import org.p2p.solanaj.core.AccountMeta;
import org.p2p.solanaj.core.PublicKey;
import org.p2p.solanaj.core.TransactionInstruction;
import org.p2p.solanaj.utils.Base58;
import org.p2p.solanaj.utils.TweetNaclFast;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class TransactionServiceTest {

    private static final ObjectMapper JSON = new ObjectMapper();
    private static final String KEY = "campaign:open";
    private static final String FIRST_BLOCKHASH = "SysvarRent111111111111111111111111111111111";
    private static final String NEXT_BLOCKHASH = "SysvarC1ock11111111111111111111111111111111";
    private static final int LAST_VALID = 100;

    private final Account operator = new Account();
    private final SolanaRpc rpc = mock(SolanaRpc.class);
    private final PlatformSigners signers = mock(PlatformSigners.class);
    private final TransactionRepository repository = mock(TransactionRepository.class);
    private final Map<String, TransactionRecord> stored = new HashMap<>();
    private TransactionService service;

    @BeforeEach
    void setUp() {
        when(signers.available()).thenReturn(true);
        when(signers.get(any())).thenReturn(operator);
        when(rpc.latestBlockhash()).thenReturn(new Blockhash(FIRST_BLOCKHASH, LAST_VALID), new Blockhash(NEXT_BLOCKHASH, LAST_VALID + 150));
        when(repository.find(anyString())).thenAnswer(call -> Optional.ofNullable(stored.get(call.<String>getArgument(0))));
        when(repository.findUnsettled(anyInt())).thenAnswer(call -> stored.values().stream()
                .filter(record -> record.state() != TransactionState.FAILED && record.state() != TransactionState.FINALIZED).toList());
        doAnswer(call -> {
            SignedTransaction signed = call.getArgument(3);
            stored.put(call.getArgument(0), new TransactionRecord(1, call.getArgument(0), call.getArgument(1), call.getArgument(2), signed.wire(),
                    signed.signature(), List.of(), call.getArgument(4), TransactionState.SIGNED, null, null, 0, 0));
            return null;
        }).when(repository).insert(anyString(), any(), anyString(), any(), anyLong());
        when(repository.update(any())).thenAnswer(call -> {
            TransactionRecord next = call.getArgument(0);
            stored.put(next.operationKey(), next);
            return true;
        });
        service = new TransactionService(repository, rpc, signers, new ProgramIdl(JSON));
    }

    private TransactionInstruction instruction(int data) {
        return new TransactionInstruction(new PublicKey(NEXT_BLOCKHASH), List.of(new AccountMeta(operator.getPublicKey(), true, true)), new byte[]{(byte) data});
    }

    private TransactionRecord submit() {
        return service.submit(KEY, SignerRole.OPERATOR, instruction(1));
    }

    private void observe(long finalizedHeight, SignatureStatus... statuses) {
        when(rpc.finalizedBlock()).thenReturn(new FinalizedBlock(500, finalizedHeight));
        doAnswer(call -> {
            List<SignatureStatus> answer = new ArrayList<>(Arrays.asList(statuses));
            while (answer.size() < call.<List<String>>getArgument(0).size()) {
                answer.add(null);
            }
            return new SignatureStatuses(500, answer);
        }).when(rpc).signatureStatuses(any());
        service.reconcile();
    }

    private static RpcErrorException refusal(String error) throws Exception {
        RpcErrorException refused = mock(RpcErrorException.class);
        JsonNode reason = JSON.readTree(error);
        when(refused.transactionError()).thenReturn(reason);
        return refused;
    }

    @Test
    void storesTheSignedBytesBeforeSendingAndNeverSignsAnOperationTwice() {
        doAnswer(call -> {
            assertThat(stored.get(KEY).wireTransaction()).isEqualTo(call.<String>getArgument(0));
            return null;
        }).when(rpc).sendTransaction(anyString());

        assertThat(submit().state()).isEqualTo(TransactionState.SUBMITTED);
        assertThat(submit().signature()).isEqualTo(stored.get(KEY).signature());
        verify(rpc, times(1)).sendTransaction(anyString());
        assertThatThrownBy(() -> service.submit(KEY, SignerRole.OPERATOR, instruction(2))).isInstanceOf(ApiException.class)
                .hasMessageContaining("another instruction");
    }

    @Test
    void aProgramRefusalOfAFirstSendIsFinalAndNamed() throws Exception {
        doThrow(refusal("{\"InstructionError\":[0,{\"Custom\":6000}]}")).when(rpc).sendTransaction(anyString());
        TransactionRecord refused = submit();
        assertThat(refused.state()).isEqualTo(TransactionState.FAILED);
        assertThat(refused.error()).isEqualTo("NotAuthorized");
    }

    @Test
    void aMissingSolBalanceIsRetriedInsteadOfFailing() throws Exception {
        doThrow(refusal("{\"InstructionError\":[0,{\"Custom\":1}]}")).doNothing().when(rpc).sendTransaction(anyString());
        TransactionRecord waiting = submit();
        assertThat(waiting.state()).isEqualTo(TransactionState.SIGNED);
        assertThat(waiting.error()).isEqualTo("INSUFFICIENT_SOL");
        observe(LAST_VALID);
        assertThat(stored.get(KEY).state()).isEqualTo(TransactionState.SUBMITTED);
        assertThat(stored.get(KEY).error()).isNull();
    }

    @Test
    void aLostReplyIsAnsweredWithTheSameBytesAndALaterRefusalIsNotFinal() throws Exception {
        RpcErrorException alreadyRecorded = refusal("{\"InstructionError\":[0,{\"Custom\":6011}]}");
        doThrow(new RpcException("timeout")).doThrow(alreadyRecorded).when(rpc).sendTransaction(anyString());
        TransactionRecord unknown = submit();
        observe(LAST_VALID);
        verify(rpc, times(2)).sendTransaction(unknown.wireTransaction());
        assertThat(stored.get(KEY).state()).as("the first send may have landed").isEqualTo(TransactionState.SIGNED);

        observe(LAST_VALID, new SignatureStatus("finalized", 321, NullNode.getInstance()));
        assertThat(stored.get(KEY).state()).isEqualTo(TransactionState.FINALIZED);
        assertThat(stored.get(KEY).slot()).isEqualTo(321);
    }

    @Test
    void signsAgainOnlyAfterTheBlockhashExpiredTwiceAndKeepsWatchingTheOldSignature() {
        doNothing().when(rpc).sendTransaction(anyString());
        TransactionRecord first = submit();
        observe(LAST_VALID + 1);
        assertThat(stored.get(KEY).signature()).isEqualTo(first.signature());
        observe(LAST_VALID + 1);
        TransactionRecord second = stored.get(KEY);
        assertThat(second.signature()).isNotEqualTo(first.signature());
        assertThat(second.expiredSignatures()).containsExactly(first.signature());

        observe(LAST_VALID + 2, new SignatureStatus("confirmed", 400, NullNode.getInstance()));
        assertThat(stored.get(KEY).signature()).as("the first attempt landed after all").isEqualTo(first.signature());
        assertThat(stored.get(KEY).state()).isEqualTo(TransactionState.CONFIRMED);
    }

    @Test
    void aTransactionThatFailedOnChainIsFailed() throws Exception {
        submit();
        observe(LAST_VALID, new SignatureStatus("confirmed", 400, JSON.readTree("{\"InstructionError\":[0,{\"Custom\":6021}]}")));
        assertThat(stored.get(KEY).state()).isEqualTo(TransactionState.FAILED);
        assertThat(stored.get(KEY).error()).isEqualTo("ReleaseNotDue");
    }

    @Test
    void signingAgainChangesOnlyTheBlockhashAndTheSignature() {
        SignedTransaction first = SignedTransaction.sign(instruction(1), FIRST_BLOCKHASH, operator);
        SignedTransaction again = SignedTransaction.resign(first.wire(), NEXT_BLOCKHASH, operator);
        assertThat(again).isEqualTo(SignedTransaction.sign(instruction(1), NEXT_BLOCKHASH, operator));
        byte[] bytes = Base64.getDecoder().decode(again.wire());
        assertThat(new TweetNaclFast.Signature(operator.getPublicKey().toByteArray(), new byte[0])
                .detached_verify(Arrays.copyOfRange(bytes, 65, bytes.length), Base58.decode(again.signature()))).isTrue();
    }
}
