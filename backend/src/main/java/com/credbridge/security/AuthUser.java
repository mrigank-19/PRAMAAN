package com.credbridge.security;

import java.util.UUID;

public record AuthUser(UUID userId, String role, UUID smeId) {
    public boolean isAdmin() {
        return "ADMIN".equals(role);
    }
}
