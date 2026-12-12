package com.credbridge.auth;

import com.credbridge.audit.AuditService;
import com.credbridge.security.AuthUser;
import com.credbridge.security.JwtService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    public static final List<String> SOURCE_TYPES =
            List.of("bank", "gst", "invoices", "shipping", "utility", "marketplace", "tally");

    record SignupRequest(@NotBlank String fullName, @NotBlank @Email String email, @NotBlank String mobile,
                         @NotBlank @Size(min = 6, max = 100) String password) {}

    record LoginRequest(@NotBlank String email, @NotBlank String password) {}

    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    private final AuditService audit;

    public AuthController(JdbcTemplate jdbc, PasswordEncoder encoder, JwtService jwt, AuditService audit) {
        this.audit = audit;
        this.jdbc = jdbc;
        this.encoder = encoder;
        this.jwt = jwt;
    }

    @PostMapping("/signup")
    @Transactional
    public Map<String, Object> signup(@Valid @RequestBody SignupRequest req) {
        UUID smeId = UUID.randomUUID();
        UUID userId = UUID.randomUUID();
        jdbc.update("INSERT INTO smes (id) VALUES (?)", smeId);
        for (String type : SOURCE_TYPES) {
            jdbc.update("INSERT INTO data_sources (sme_id, source_type) VALUES (?, ?)", smeId, type);
        }
        try {
            jdbc.update("""
                    INSERT INTO users (id, sme_id, full_name, email, mobile, password_hash, role)
                    VALUES (?, ?, ?, ?, ?, ?, 'SME_OWNER')""",
                    userId, smeId, req.fullName().trim(), req.email().trim(), req.mobile().trim(),
                    encoder.encode(req.password()));
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "An account with this email already exists");
        }
        audit.record("owner", userId, smeId, "account_created", "New business account created");
        return session(new AuthUser(userId, "SME_OWNER", smeId), req.fullName().trim(), req.email().trim(),
                req.mobile().trim());
    }

    @PostMapping("/login")
    public Map<String, Object> login(@Valid @RequestBody LoginRequest req) {
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT id, sme_id, full_name, email, mobile, password_hash, role
                FROM users WHERE lower(email) = lower(?)""", req.email().trim());
        if (rows.isEmpty() || !encoder.matches(req.password(), (String) rows.get(0).get("password_hash"))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Incorrect email or password");
        }
        Map<String, Object> u = rows.get(0);
        AuthUser user = new AuthUser((UUID) u.get("id"), (String) u.get("role"), (UUID) u.get("sme_id"));
        if (user.isAdmin()) {
            audit.record("admin", user.userId(), null, "admin_login", "Admin signed in");
        }
        return session(user, (String) u.get("full_name"), (String) u.get("email"), (String) u.get("mobile"));
    }

    private Map<String, Object> session(AuthUser user, String fullName, String email, String mobile) {
        Map<String, Object> profile = new java.util.LinkedHashMap<>();
        profile.put("id", user.userId());
        profile.put("fullName", fullName);
        profile.put("email", email);
        profile.put("mobile", mobile);
        profile.put("role", user.role());
        profile.put("smeId", user.smeId());
        return Map.of("token", jwt.issue(user), "user", profile);
    }
}
