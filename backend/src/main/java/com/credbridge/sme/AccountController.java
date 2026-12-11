package com.credbridge.sme;

import com.credbridge.common.Api;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/me")
public class AccountController {
    record ProfileRequest(@NotBlank String fullName, @NotBlank @Email String email, @NotBlank String mobile) {}

    record PasswordRequest(@NotBlank String currentPassword, @NotBlank @Size(min = 6, max = 100) String newPassword) {}

    private final JdbcTemplate jdbc;
    private final PasswordEncoder encoder;

    public AccountController(JdbcTemplate jdbc, PasswordEncoder encoder) {
        this.jdbc = jdbc;
        this.encoder = encoder;
    }

    @GetMapping
    public Map<String, Object> me() {
        return profile();
    }

    @PutMapping
    public Map<String, Object> update(@Valid @RequestBody ProfileRequest req) {
        try {
            jdbc.update("UPDATE users SET full_name = ?, email = ?, mobile = ? WHERE id = ?",
                    req.fullName().trim(), req.email().trim(), req.mobile().trim(), Api.user().userId());
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "That email is already used by another account");
        }
        return profile();
    }

    @PostMapping("/password")
    public Map<String, Object> changePassword(@Valid @RequestBody PasswordRequest req) {
        String hash = jdbc.queryForObject("SELECT password_hash FROM users WHERE id = ?", String.class,
                Api.user().userId());
        if (!encoder.matches(req.currentPassword(), hash)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect");
        }
        jdbc.update("UPDATE users SET password_hash = ? WHERE id = ?", encoder.encode(req.newPassword()),
                Api.user().userId());
        return Map.of("ok", true);
    }

    private Map<String, Object> profile() {
        Map<String, Object> u = jdbc.queryForMap(
                "SELECT id, sme_id, full_name, email, mobile, role FROM users WHERE id = ?", Api.user().userId());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", u.get("id"));
        out.put("fullName", u.get("full_name"));
        out.put("email", u.get("email"));
        out.put("mobile", u.get("mobile"));
        out.put("role", u.get("role"));
        out.put("smeId", u.get("sme_id"));
        return out;
    }
}
