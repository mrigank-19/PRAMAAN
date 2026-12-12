package com.credbridge.sme;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/** The "N of 8 verification steps" figure: account, business details, identity, bank, GST, invoices, shipping, +1 of utility/marketplace. */
@Service
public class ProgressService {
    public static final List<String> REQUIRED_SOURCES = List.of("bank", "gst", "invoices", "shipping");
    public static final List<String> OPTIONAL_SOURCES = List.of("utility", "marketplace");
    public static final int TOTAL = 3 + REQUIRED_SOURCES.size() + 1;

    public record Progress(int completed, int total, boolean isComplete) {}

    private final JdbcTemplate jdbc;

    public ProgressService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public Progress compute(UUID smeId) {
        Map<String, Object> sme = jdbc.queryForMap("""
                SELECT business_name, industry, gstin, address, years_in_operation, identity_verified_at
                FROM smes WHERE id = ?""", smeId);
        Set<String> connected = jdbc.queryForList(
                        "SELECT source_type FROM data_sources WHERE sme_id = ? AND status = 'connected'",
                        String.class, smeId).stream().collect(Collectors.toSet());

        int done = 1; // account exists
        if (detailsComplete(sme)) done++;
        if (sme.get("identity_verified_at") != null) done++;
        done += (int) REQUIRED_SOURCES.stream().filter(connected::contains).count();
        if (OPTIONAL_SOURCES.stream().anyMatch(connected::contains)) done++;
        return new Progress(done, TOTAL, done >= TOTAL);
    }

    /**
     * A score needs the whole core picture: details, identity and all four core sources (bank, GST, invoices, shipping).
     * A single source can't be cross-checked, so it would give a number that looks more certain than it is.
     * The last step (utility or marketplace) is only needed for the passport.
     */
    public boolean canScore(UUID smeId) {
        Map<String, Object> sme = jdbc.queryForMap("""
                SELECT business_name, industry, gstin, address, years_in_operation, identity_verified_at
                FROM smes WHERE id = ?""", smeId);
        Set<String> connected = jdbc.queryForList(
                        "SELECT source_type FROM data_sources WHERE sme_id = ? AND status = 'connected'",
                        String.class, smeId).stream().collect(Collectors.toSet());
        return detailsComplete(sme) && sme.get("identity_verified_at") != null && connected.containsAll(REQUIRED_SOURCES);
    }

    public static boolean detailsComplete(Map<String, Object> sme) {
        return notBlank(sme.get("business_name")) && notBlank(sme.get("industry")) && notBlank(sme.get("gstin"))
                && notBlank(sme.get("address")) && sme.get("years_in_operation") != null;
    }

    private static boolean notBlank(Object o) {
        return o instanceof String s && !s.isBlank();
    }
}
