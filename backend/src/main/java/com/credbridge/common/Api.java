package com.credbridge.common;

import com.credbridge.security.AuthUser;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

public final class Api {
    private Api() {}

    public static AuthUser user() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof AuthUser u)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        }
        return u;
    }

    /** The SME the signed-in owner belongs to. Never taken from the request. */
    public static UUID smeId() {
        UUID id = user().smeId();
        if (id == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No business is linked to this account");
        }
        return id;
    }
}
