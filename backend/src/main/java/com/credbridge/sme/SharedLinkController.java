package com.credbridge.sme;

import com.credbridge.audit.AuditService;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * Public: what someone with a share link may see. Only the fields the owner picked are returned.
 * Never any score reasoning, flags or buyer names.
 */
@RestController
public class SharedLinkController {
    private final JdbcTemplate jdbc;
    private final PassportService passports;
    private final SharedDataService shared;
    private final AuditService audit;

    public SharedLinkController(JdbcTemplate jdbc, PassportService passports, SharedDataService shared, AuditService audit) {
        this.jdbc = jdbc;
        this.passports = passports;
        this.shared = shared;
        this.audit = audit;
    }

    @GetMapping("/api/shared/{token}")
    public Map<String, Object> view(@PathVariable String token) {
        if (token == null || token.length() > 64) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This link doesn't exist");
        }
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT id, sme_id, fields, expires_at::text AS expires_at, revoked_at, expires_at < now() AS expired
                FROM share_links WHERE token = ?""", token);
        if (rows.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This link doesn't exist");
        }
        Map<String, Object> link = rows.get(0);
        if (link.get("revoked_at") != null) {
            throw new ResponseStatusException(HttpStatus.GONE, "The business turned this link off");
        }
        if (Boolean.TRUE.equals(link.get("expired"))) {
            throw new ResponseStatusException(HttpStatus.GONE, "This link has expired");
        }
        UUID smeId = (UUID) link.get("sme_id");
        Map<String, Object> passport = passports.latest(smeId);
        if (passport == null) {
            throw new ResponseStatusException(HttpStatus.GONE, "This passport is no longer available");
        }
        jdbc.update("UPDATE share_links SET views = views + 1 WHERE id = ?", link.get("id"));
        audit.record("system", null, smeId, "share_link_viewed", "Someone opened your share link");

        Map<String, Object> out = shared.build(smeId, (String) link.get("fields"), passport);
        out.put("expiresAt", link.get("expires_at"));
        return out;
    }
}
