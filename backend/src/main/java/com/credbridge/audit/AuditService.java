package com.credbridge.audit;

import com.credbridge.security.AuthUser;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

/** Writes the audit trail. A failure here must never break the action being recorded. */
@Service
public class AuditService {
    private static final Logger log = LoggerFactory.getLogger(AuditService.class);
    private final JdbcTemplate jdbc;

    public AuditService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Records an action by whoever is signed in (or "system" when there is no request, e.g. blockchain anchoring). */
    public void record(String action, UUID smeId, String detail) {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthUser u) {
            record(u.isAdmin() ? "admin" : "owner", u.userId(), smeId, action, detail);
        } else {
            record("system", null, smeId, action, detail);
        }
    }

    public void record(String actorType, UUID userId, UUID smeId, String action, String detail) {
        try {
            String label = null;
            if (userId != null) {
                List<String> emails = jdbc.queryForList("SELECT email FROM users WHERE id = ?", String.class, userId);
                label = emails.isEmpty() ? null : emails.get(0);
            }
            jdbc.update("INSERT INTO audit_events (actor_type, actor_user_id, actor_label, sme_id, action, detail) VALUES (?,?,?,?,?,?)",
                    actorType, userId, label, smeId, action, detail);
        } catch (Exception e) {
            log.warn("Could not write audit event {}: {}", action, e.toString());
        }
    }

    public Map<String, Object> page(String action, UUID smeId, int limit, int offset) {
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        java.util.ArrayList<Object> args = new java.util.ArrayList<>();
        if (action != null && !action.isBlank() && !action.equals("all")) {
            where.append(" AND a.action = ?");
            args.add(action);
        }
        if (smeId != null) {
            where.append(" AND a.sme_id = ?");
            args.add(smeId);
        }
        Integer total = jdbc.queryForObject("SELECT count(*)::int FROM audit_events a" + where, Integer.class, args.toArray());
        args.add(limit);
        args.add(offset);
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT a.at::text AS "at", a.actor_type AS "actorType", a.actor_label AS "actor", a.action AS "action",
                       a.detail AS "detail", a.sme_id::text AS "smeId", s.business_name AS "businessName",
                       p.id::text AS "passportId", p.chain_tx AS "chainTx", p.chain_status AS "chainStatus"
                FROM audit_events a LEFT JOIN smes s ON s.id = a.sme_id
                LEFT JOIN passports p ON p.id::text = (regexp_match(a.detail, 'Passport ([0-9a-f-]{36})'))[1]""" + where
                + " ORDER BY a.at DESC LIMIT ? OFFSET ?", args.toArray());
        return Map.of("total", total == null ? 0 : total, "rows", rows,
                "actions", jdbc.queryForList("SELECT DISTINCT action FROM audit_events ORDER BY action", String.class));
    }
}
