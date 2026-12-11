package com.credbridge.chain;

import com.credbridge.sme.PassportService;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/** Public, read-only: a lender can check a passport without signing in. */
@RestController
@RequestMapping("/api/verify")
public class VerifyController {
    private final PassportService passports;

    public VerifyController(PassportService passports) {
        this.passports = passports;
    }

    @GetMapping("/{passportId}")
    public Map<String, Object> verify(@PathVariable String passportId) {
        UUID id;
        try {
            id = UUID.fromString(passportId.trim());
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "That is not a valid passport ID");
        }
        return passports.verify(id);
    }
}
