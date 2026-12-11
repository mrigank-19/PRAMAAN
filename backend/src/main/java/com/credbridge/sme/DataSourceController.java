package com.credbridge.sme;

import com.credbridge.audit.AuditService;
import com.credbridge.auth.AuthController;
import com.credbridge.common.Api;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/data-sources")
public class DataSourceController {
    private final JdbcTemplate jdbc;
    private final SyntheticConnector connector;
    private final com.credbridge.verification.VerificationService verification;
    private final AuditService audit;

    public DataSourceController(JdbcTemplate jdbc, SyntheticConnector connector, AuditService audit,
                                com.credbridge.verification.VerificationService verification) {
        this.verification = verification;
        this.audit = audit;
        this.jdbc = jdbc;
        this.connector = connector;
    }

    @GetMapping
    public List<Map<String, Object>> list() {
        return sources(Api.smeId());
    }

    @PostMapping("/{type}/connect")
    @Transactional
    public List<Map<String, Object>> connect(@PathVariable String type) {
        UUID smeId = Api.smeId();
        if (!AuthController.SOURCE_TYPES.contains(type)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown data source " + type);
        }
        String status = jdbc.queryForObject(
                "SELECT status FROM data_sources WHERE sme_id = ? AND source_type = ? FOR UPDATE",
                String.class, smeId, type);
        if (!"connected".equals(status)) {
            jdbc.update("UPDATE data_sources SET status = 'connected', connected_at = now() WHERE sme_id = ? AND source_type = ?",
                    smeId, type);
            // Seeded demo businesses already carry their records; only fresh signups ingest.
            String persona = jdbc.queryForObject("SELECT persona_type FROM smes WHERE id = ?", String.class, smeId);
            if (persona == null) {
                connector.ingest(smeId, type);
            }
            audit.record("source_connected", smeId, "Connected " + type);
            verification.evict(smeId);
        }
        return sources(smeId);
    }

    private List<Map<String, Object>> sources(UUID smeId) {
        return jdbc.queryForList("""
                SELECT source_type AS "sourceType", status, connected_at::text AS "connectedAt"
                FROM data_sources WHERE sme_id = ?
                ORDER BY array_position(ARRAY['bank','gst','invoices','shipping','utility','marketplace'], source_type)""",
                smeId);
    }
}
