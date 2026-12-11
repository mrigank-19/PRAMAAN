package com.credbridge.sme;

import com.credbridge.audit.AuditService;
import com.credbridge.chain.ChainService;
import com.credbridge.verification.VerificationService;
import com.fasterxml.jackson.databind.JsonNode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PassportService {
    private static final Logger log = LoggerFactory.getLogger(PassportService.class);
    private static final ExecutorService ANCHOR_POOL = Executors.newFixedThreadPool(2);

    private final JdbcTemplate jdbc;
    private final ProgressService progress;
    private final ScoreService scores;
    private final VerificationService verification;
    private final ChainService chain;
    private final AuditService audit;

    public PassportService(JdbcTemplate jdbc, ProgressService progress, ScoreService scores,
                           VerificationService verification, ChainService chain, AuditService audit) {
        this.audit = audit;
        this.jdbc = jdbc;
        this.progress = progress;
        this.scores = scores;
        this.verification = verification;
        this.chain = chain;
    }

    private static final String SELECT = """
            SELECT id::text AS "id", passport_hash AS "passportHash", verification_level AS "verificationLevel",
                   net_score::float8 AS "netScore", issued_at::text AS "issuedAt",
                   chain_status AS "chainStatus", chain_tx AS "chainTx",
                   chain_anchored_at::text AS "chainAnchoredAt", chain_error AS "chainError"
            FROM passports""";

    public Map<String, Object> latest(UUID smeId) {
        List<Map<String, Object>> rows = jdbc.queryForList(SELECT + " WHERE sme_id = ? ORDER BY issued_at DESC LIMIT 1", smeId);
        if (rows.isEmpty()) return null;
        Map<String, Object> p = new LinkedHashMap<>(rows.get(0));
        p.put("chainEnabled", chain.enabled());
        p.put("chainNetwork", chain.networkName());
        p.put("chainExplorerUrl", chain.explorerUrl((String) p.get("chainTx")));
        return p;
    }

    /** The exact text that is hashed. Changing any of these fields in the database changes the hash. */
    static String canonical(String id, String smeId, String netScore2dp, String level, long issuedAtMillis) {
        return "credbridge-passport-v1|" + id + "|" + smeId + "|" + netScore2dp + "|" + (level == null ? "" : level)
                + "|" + issuedAtMillis;
    }

    public Map<String, Object> generate(UUID smeId) {
        if (!progress.compute(smeId).isComplete()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Complete all verification steps first");
        }
        JsonNode score = scores.compute(smeId);
        if (score.path("excluded").asBoolean()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "A passport can't be issued while this business is excluded from scoring");
        }
        BigDecimal net = BigDecimal.valueOf(score.path("net_score").asDouble()).setScale(2, RoundingMode.HALF_UP);
        long verified = verification.run(smeId).stream().filter(r -> r.status().equals("verified")).count();
        String level = "Confirmed by " + verified + " verified record" + (verified == 1 ? "" : "s");
        UUID id = UUID.randomUUID();
        Instant issued = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        String hash = sha256(canonical(id.toString(), smeId.toString(), net.toPlainString(), level, issued.toEpochMilli()));
        jdbc.update("""
                INSERT INTO passports (id, sme_id, passport_hash, verification_level, net_score, issued_at, chain_status)
                VALUES (?, ?, ?, ?, ?, ?, ?)""",
                id, smeId, hash, level, net, Timestamp.from(issued), chain.enabled() ? "pending" : "not_anchored");
        audit.record("passport_issued", smeId, "Passport " + id + " issued, net score " + net.toPlainString());
        if (chain.enabled()) {
            startAnchoring(id, hash, smeId);
        }
        return latest(smeId);
    }

    /** Retry for a passport whose anchoring failed (for example the wallet ran out of test coins). */
    public Map<String, Object> retryAnchor(UUID smeId) {
        Map<String, Object> p = latest(smeId);
        if (p == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "No passport yet");
        if (!chain.enabled()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Blockchain is not configured");
        if ("failed".equals(p.get("chainStatus"))) {
            jdbc.update("UPDATE passports SET chain_status = 'pending', chain_error = NULL WHERE id = ?::uuid", p.get("id"));
            startAnchoring(UUID.fromString((String) p.get("id")), (String) p.get("passportHash"), smeId);
        }
        return latest(smeId);
    }

    private void startAnchoring(UUID id, String hash, UUID smeId) {
        ANCHOR_POOL.submit(() -> {
            try {
                String tx = chain.anchor(id, hash);
                jdbc.update("UPDATE passports SET chain_status = 'anchored', chain_tx = ?, chain_anchored_at = now() WHERE id = ?",
                        tx, id);
                audit.record("system", null, smeId, "passport_anchored", "Passport " + id + " recorded on the blockchain");
            } catch (Exception e) {
                log.warn("Anchoring passport {} failed: {}", id, e.toString());
                String msg = String.valueOf(e.getMessage());
                jdbc.update("UPDATE passports SET chain_status = 'failed', chain_error = ? WHERE id = ?",
                        msg.length() > 300 ? msg.substring(0, 300) : msg, id);
                audit.record("system", null, smeId, "passport_anchor_failed", "Passport " + id + ": " + (msg.length() > 120 ? msg.substring(0, 120) : msg));
            }
        });
    }

    /**
     * Public check used by lenders. Recomputes the fingerprint from the stored record and compares it with
     * the stored hash and with what the blockchain holds.
     */
    public Map<String, Object> verify(UUID passportId) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT p.id::text AS id, p.sme_id::text AS sme_id, p.passport_hash, p.verification_level,
                       p.net_score::text AS net_score, floor(extract(epoch from p.issued_at) * 1000)::bigint AS issued_ms,
                       p.issued_at::text AS issued_at, p.chain_status, p.chain_tx, p.chain_anchored_at::text AS anchored_at,
                       s.business_name
                FROM passports p JOIN smes s ON s.id = p.sme_id WHERE p.id = ?""", passportId);
        Map<String, Object> out = new LinkedHashMap<>();
        if (rows.isEmpty()) {
            out.put("found", false);
            out.put("status", "NOT_FOUND");
            out.put("message", "No passport with this ID was issued by CredBridge.");
            return out;
        }
        Map<String, Object> r = rows.get(0);
        String recomputed = sha256(canonical((String) r.get("id"), (String) r.get("sme_id"), (String) r.get("net_score"),
                (String) r.get("verification_level"), ((Number) r.get("issued_ms")).longValue()));
        String stored = (String) r.get("passport_hash");
        boolean intact = recomputed.equals(stored);

        out.put("found", true);
        out.put("passportId", r.get("id"));
        out.put("businessName", r.get("business_name"));
        out.put("netScore", Double.valueOf((String) r.get("net_score")));
        out.put("verificationLevel", r.get("verification_level"));
        out.put("issuedAt", r.get("issued_at"));
        out.put("fingerprint", stored);
        out.put("recordIntact", intact);

        Map<String, Object> c = new LinkedHashMap<>();
        c.put("enabled", chain.enabled());
        c.put("network", chain.networkName());
        c.put("status", r.get("chain_status"));
        c.put("txHash", r.get("chain_tx"));
        c.put("explorerUrl", chain.explorerUrl((String) r.get("chain_tx")));
        c.put("anchoredAt", r.get("anchored_at"));
        Boolean matches = null;
        String chainError = null;
        if (chain.enabled() && "anchored".equals(r.get("chain_status"))) {
            try {
                var onChain = chain.read(passportId);
                matches = onChain.isPresent() && onChain.get().hash().equals(recomputed);
                c.put("onChainFingerprint", onChain.map(ChainService.OnChain::hash).orElse(null));
            } catch (Exception e) {
                chainError = "Could not reach the blockchain right now";
            }
        }
        c.put("matchesChain", matches);
        if (chainError != null) c.put("error", chainError);
        out.put("chain", c);

        String status;
        String message;
        if (!intact || Boolean.FALSE.equals(matches)) {
            status = "TAMPERED";
            message = "This record does not match its fingerprint. Do not trust it.";
        } else if (Boolean.TRUE.equals(matches)) {
            status = "VERIFIED_ON_CHAIN";
            message = "Genuine. This passport matches the fingerprint recorded on the blockchain.";
        } else if ("pending".equals(r.get("chain_status"))) {
            status = "ANCHORING";
            message = "The record is intact. Its fingerprint is being written to the blockchain.";
        } else {
            status = "INTACT_NOT_ANCHORED";
            message = "The record is intact, but its fingerprint is not on a blockchain.";
        }
        out.put("status", status);
        out.put("message", message);
        return out;
    }

    static String sha256(String s) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
