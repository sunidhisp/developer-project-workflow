package com.devflow.security;

import com.devflow.domain.GlobalRole;

/** What we keep in the SecurityContext for the current request. Loaded fresh from the DB each request. */
public record AuthenticatedUser(Long id, String username, GlobalRole globalRole) {

    public boolean isAdmin() {
        return globalRole == GlobalRole.ADMIN;
    }
}
