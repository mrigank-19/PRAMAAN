package com.credbridge.chain;

import java.math.BigInteger;
import java.nio.ByteBuffer;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.web3j.abi.FunctionEncoder;
import org.web3j.abi.FunctionReturnDecoder;
import org.web3j.abi.TypeReference;
import org.web3j.abi.datatypes.Function;
import org.web3j.abi.datatypes.Type;
import org.web3j.abi.datatypes.generated.Bytes32;
import org.web3j.abi.datatypes.generated.Uint64;
import org.web3j.crypto.Credentials;
import org.web3j.protocol.Web3j;
import org.web3j.protocol.core.DefaultBlockParameterName;
import org.web3j.protocol.core.methods.request.Transaction;
import org.web3j.protocol.core.methods.response.EthSendTransaction;
import org.web3j.protocol.core.methods.response.TransactionReceipt;
import org.web3j.protocol.http.HttpService;
import org.web3j.tx.RawTransactionManager;
import org.web3j.tx.response.PollingTransactionReceiptProcessor;

/**
 * Talks to the PassportRegistry contract. Only a SHA-256 fingerprint of a passport is ever
 * written; no business data goes on chain. Disabled (no-op) unless the chain is configured.
 */
@Service
public class ChainService {
    private static final Logger log = LoggerFactory.getLogger(ChainService.class);

    public record OnChain(String hash, long timestamp) {}

    private final String rpcUrl;
    private final String privateKey;
    private final String contract;
    private final String networkName;
    private final String explorerTxUrl;
    private Web3j web3j;
    private Credentials credentials;
    private long chainId;

    public ChainService(@Value("${credbridge.blockchain.rpc-url:}") String rpcUrl,
                        @Value("${credbridge.blockchain.private-key:}") String privateKey,
                        @Value("${credbridge.blockchain.contract:}") String contract,
                        @Value("${credbridge.blockchain.network-name:Local test chain}") String networkName,
                        @Value("${credbridge.blockchain.explorer-tx-url:}") String explorerTxUrl) {
        this.rpcUrl = rpcUrl.trim();
        this.privateKey = privateKey.trim();
        this.contract = contract.trim();
        this.networkName = networkName;
        this.explorerTxUrl = explorerTxUrl.trim();
    }

    public boolean enabled() {
        return !rpcUrl.isEmpty() && !privateKey.isEmpty() && !contract.isEmpty();
    }

    public String contractAddress() {
        return contract;
    }

    public String networkName() {
        return networkName;
    }

    public String explorerUrl(String txHash) {
        return explorerTxUrl.isEmpty() || txHash == null ? null : explorerTxUrl + txHash;
    }

    private synchronized void init() throws Exception {
        if (web3j != null) return;
        web3j = Web3j.build(new HttpService(rpcUrl));
        credentials = Credentials.create(privateKey);
        chainId = web3j.ethChainId().send().getChainId().longValueExact();
        log.info("Blockchain anchoring on: network '{}', chainId {}, issuer {}", networkName, chainId, credentials.getAddress());
    }

    /** UUID (16 bytes) placed in the first 16 bytes of a bytes32. */
    static byte[] idBytes(UUID id) {
        ByteBuffer b = ByteBuffer.allocate(32);
        b.putLong(id.getMostSignificantBits()).putLong(id.getLeastSignificantBits());
        return b.array();
    }

    /** Writes the fingerprint on chain and waits until it is mined. Returns the transaction hash. */
    public String anchor(UUID passportId, String hashHex) throws Exception {
        init();
        Function fn = new Function("anchor",
                List.of(new Bytes32(idBytes(passportId)), new Bytes32(HexFormat.of().parseHex(hashHex))), List.of());
        String data = FunctionEncoder.encode(fn);

        BigInteger gasPrice = web3j.ethGasPrice().send().getGasPrice();
        BigInteger tip;
        try {
            tip = web3j.ethMaxPriorityFeePerGas().send().getMaxPriorityFeePerGas();
        } catch (Exception e) {
            tip = gasPrice.divide(BigInteger.TEN);
        }
        BigInteger maxFee = gasPrice.multiply(BigInteger.TWO).add(tip);

        RawTransactionManager tm = new RawTransactionManager(web3j, credentials, chainId);
        EthSendTransaction sent = tm.sendEIP1559Transaction(chainId, tip, maxFee, BigInteger.valueOf(150_000),
                contract, data, BigInteger.ZERO);
        if (sent.hasError()) {
            throw new IllegalStateException(sent.getError().getMessage());
        }
        TransactionReceipt receipt = new PollingTransactionReceiptProcessor(web3j, 2000, 30)
                .waitForTransactionReceipt(sent.getTransactionHash());
        if (!receipt.isStatusOK()) {
            throw new IllegalStateException("Transaction reverted");
        }
        return receipt.getTransactionHash();
    }

    /** Latest block number, or empty when the chain is off or unreachable. */
    public Optional<Long> blockNumber() {
        if (!enabled()) return Optional.empty();
        try {
            init();
            return Optional.of(web3j.ethBlockNumber().send().getBlockNumber().longValueExact());
        } catch (Exception e) {
            return Optional.empty();
        }
    }

    /** Reads what the chain holds for this passport, if anything. */
    public Optional<OnChain> read(UUID passportId) throws Exception {
        init();
        Function fn = new Function("anchored", List.of(new Bytes32(idBytes(passportId))),
                List.of(new TypeReference<Bytes32>() {}, new TypeReference<Uint64>() {}));
        var resp = web3j.ethCall(Transaction.createEthCallTransaction(credentials.getAddress(), contract,
                FunctionEncoder.encode(fn)), DefaultBlockParameterName.LATEST).send();
        if (resp.hasError()) {
            throw new IllegalStateException(resp.getError().getMessage());
        }
        List<Type> out = FunctionReturnDecoder.decode(resp.getValue(), fn.getOutputParameters());
        byte[] hash = ((Bytes32) out.get(0)).getValue();
        long ts = ((Uint64) out.get(1)).getValue().longValueExact();
        if (ts == 0 || Arrays.equals(hash, new byte[32])) return Optional.empty();
        return Optional.of(new OnChain(HexFormat.of().formatHex(hash), ts));
    }
}
