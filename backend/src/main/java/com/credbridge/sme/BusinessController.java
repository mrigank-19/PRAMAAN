package com.credbridge.sme;

import com.credbridge.common.Api;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/business")
public class BusinessController {
    static final Set<String> INDUSTRIES = Set.of("textiles", "trading", "manufacturing", "retail", "services");

    record DetailsRequest(@NotBlank String businessName, @NotBlank String industry, @NotBlank String gstin,
                          @NotBlank String address, @Min(0) @Max(100) int yearsInOperation) {}

    record IdentityRequest(@NotBlank @Pattern(regexp = "(?i)[A-Z]{5}[0-9]{4}[A-Z]", message = "PAN must look like ABCDE1234F") String ownerPan,
                           @NotBlank String aadhaar) {}

    record StepRequest(@Min(0) @Max(4) int step) {}

    private final JdbcTemplate jdbc;
    private final ProgressService progress;

    public BusinessController(JdbcTemplate jdbc, ProgressService progress) {
        this.jdbc = jdbc;
        this.progress = progress;
    }

    @GetMapping
    public Map<String, Object> get() {
        UUID smeId = Api.smeId();
        Map<String, Object> s = jdbc.queryForMap("""
                SELECT business_name, industry, gstin, address, years_in_operation, owner_pan,
                       owner_aadhaar_masked, identity_verified_at, consent_given_at, onboarding_step
                FROM smes WHERE id = ?""", smeId);
        boolean details = ProgressService.detailsComplete(s);
        boolean identity = s.get("identity_verified_at") != null;
        boolean consent = s.get("consent_given_at") != null;
        boolean anySource = Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM data_sources WHERE sme_id = ? AND status = 'connected')",
                Boolean.class, smeId));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("details", details ? Map.of(
                "businessName", s.get("business_name"), "industry", s.get("industry"), "gstin", s.get("gstin"),
                "address", s.get("address"), "yearsInOperation", s.get("years_in_operation")) : null);
        out.put("identity", identity ? Map.of(
                "ownerPan", s.get("owner_pan"), "ownerAadhaarMasked", s.get("owner_aadhaar_masked"),
                "verified", true, "verifiedAt", s.get("identity_verified_at").toString()) : null);
        out.put("consentGiven", consent);
        out.put("anySourceConnected", anySource);
        out.put("onboardingStep", s.get("onboarding_step"));
        out.put("onboardingComplete", details && identity && anySource && consent);
        out.put("progress", progress.compute(smeId));
        return out;
    }

    @PutMapping("/details")
    public Map<String, Object> saveDetails(@Valid @RequestBody DetailsRequest req) {
        String industry = req.industry().trim().toLowerCase();
        if (!INDUSTRIES.contains(industry)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Industry must be one of " + INDUSTRIES);
        }
        jdbc.update("""
                UPDATE smes SET business_name = ?, industry = ?, gstin = ?, address = ?, years_in_operation = ?
                WHERE id = ?""",
                req.businessName().trim(), industry, req.gstin().trim().toUpperCase(), req.address().trim(),
                req.yearsInOperation(), Api.smeId());
        return get();
    }

    /** Simulated DigiLocker check: validates the shape of PAN/Aadhaar only, and never stores the full Aadhaar. */
    @PostMapping("/identity")
    public Map<String, Object> identity(@Valid @RequestBody IdentityRequest req) {
        String digits = req.aadhaar().replaceAll("\\D", "");
        if (digits.length() != 12) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Aadhaar must be 12 digits");
        }
        jdbc.update("""
                UPDATE smes SET owner_pan = ?, owner_aadhaar_masked = ?, identity_verified_at = now() WHERE id = ?""",
                req.ownerPan().toUpperCase(), "XXXX-XXXX-" + digits.substring(8), Api.smeId());
        return get();
    }

    @PostMapping("/consent")
    public Map<String, Object> consent() {
        jdbc.update("UPDATE smes SET consent_given_at = now() WHERE id = ?", Api.smeId());
        return get();
    }

    @PutMapping("/onboarding-step")
    public Map<String, Object> step(@Valid @RequestBody StepRequest req) {
        jdbc.update("UPDATE smes SET onboarding_step = ? WHERE id = ?", req.step(), Api.smeId());
        return get();
    }
}
