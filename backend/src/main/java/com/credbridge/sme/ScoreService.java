package com.credbridge.sme;

import com.credbridge.scoring.ScoringClient;
import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.stereotype.Service;

@Service
public class ScoreService {
    private final ScoringClient scoring;
    private final JdbcTemplate jdbc;
    private final ProgressService progress;

    public ScoreService(ScoringClient scoring, JdbcTemplate jdbc, ProgressService progress) {
        this.scoring = scoring;
        this.jdbc = jdbc;
        this.progress = progress;
    }

    /** Computes a fresh score from the SME's current records and records it when it changed. */
    public JsonNode compute(UUID smeId) {
        // A score from one or two sources would look far more certain than it is, so a business is only
        // scored once its identity and all four core sources (bank, GST, invoices, shipping) are in.
        JsonNode r = scoring.score(smeId);
        // A circular-payment finding is real however little data there is, so exclusion is always reported.
        if (!r.path("excluded").asBoolean() && !progress.canScore(smeId)) {
            ProgressService.Progress p = progress.compute(smeId);
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Not scored yet: needs identity plus bank, GST, invoices and shipping connected (" + p.completed()
                            + " of " + p.total() + " steps done).");
        }
        List<Map<String, Object>> last = jdbc.queryForList(
                "SELECT net_score::float8 AS net, excluded FROM scores WHERE sme_id = ? ORDER BY computed_at DESC LIMIT 1", smeId);
        double net = r.path("net_score").asDouble();
        boolean excluded = r.path("excluded").asBoolean();
        boolean changed = last.isEmpty() || Math.abs(((Number) last.get(0).get("net")).doubleValue() - net) > 0.005
                || !last.get(0).get("excluded").equals(excluded);
        if (changed) {
            jdbc.update("""
                    INSERT INTO scores (sme_id, base_score, macro_adjustment, net_score, excluded, detail)
                    VALUES (?, ?, ?, ?, ?, ?::jsonb)""", smeId, r.path("base_score").asDouble(),
                    r.path("macro_adjustment").asDouble(), net, excluded, r.toString());
        }
        return r;
    }
}
