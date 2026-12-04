package com.devflow.service;

import com.devflow.config.AppProperties;
import com.devflow.domain.RefreshToken;
import com.devflow.domain.User;
import com.devflow.dto.AuthDtos.AuthResponse;
import com.devflow.dto.AuthDtos.LoginRequest;
import com.devflow.dto.AuthDtos.RegisterRequest;
import com.devflow.dto.UserDtos.UserDto;
import com.devflow.exception.ApiException;
import com.devflow.repository.RefreshTokenRepository;
import com.devflow.repository.UserRepository;
import com.devflow.security.JwtService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final UserRepository users;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AppProperties props;

    /** BCrypt hash of a random string, used to keep login timing equal for unknown usernames. */
    private String dummyHash;

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (users.existsByUsernameIgnoreCase(req.username())) {
            throw ApiException.conflict("Username is already taken");
        }
        if (users.existsByEmailIgnoreCase(req.email())) {
            throw ApiException.conflict("Email is already registered");
        }
        User user = new User();
        user.setUsername(req.username().trim());
        user.setEmail(req.email().trim().toLowerCase());
        user.setFullName(req.fullName().trim());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        // globalRole defaults to USER and status to ACTIVE in the entity; the request cannot set them.
        users.save(user);
        log.info("security_event=user_registered userId={}", user.getId());
        return issueTokens(user);
    }

    @Transactional
    public AuthResponse login(LoginRequest req) {
        String id = req.usernameOrEmail().trim();
        User user = (id.contains("@") ? users.findByEmailIgnoreCase(id) : users.findByUsernameIgnoreCase(id))
                .orElse(null);
        if (user == null) {
            passwordEncoder.matches(req.password(), dummyHash());   // same cost as a real check
            log.info("security_event=login_failed reason=unknown_user");
            throw ApiException.unauthorized("Invalid username or password");
        }
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            log.info("security_event=login_failed reason=bad_password userId={}", user.getId());
            throw ApiException.unauthorized("Invalid username or password");
        }
        if (!user.isActive()) {
            log.info("security_event=login_blocked reason=suspended userId={}", user.getId());
            throw ApiException.forbidden("Account suspended. Contact an administrator.");
        }
        log.info("security_event=login_success userId={}", user.getId());
        return issueTokens(user);
    }

    /**
     * Rotating refresh tokens. Each token works once. If a token that was already used is presented
     * again, someone has a stolen copy: we revoke every session of that user.
     */
    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse refresh(String rawToken) {
        RefreshToken token = refreshTokens.findByHashForUpdate(sha256(rawToken))
                .orElseThrow(() -> ApiException.unauthorized("Invalid refresh token"));
        User user = token.getUser();
        if (token.isRevoked()) {
            log.warn("security_event=refresh_token_reuse userId={} — revoking all sessions", user.getId());
            refreshTokens.revokeAllForUser(user.getId(), Instant.now());
            user.bumpTokenVersion();
            throw ApiException.unauthorized("Invalid refresh token");
        }
        if (token.isExpired()) {
            throw ApiException.unauthorized("Refresh token expired");
        }
        if (!user.isActive()) {
            throw ApiException.forbidden("Account suspended. Contact an administrator.");
        }
        token.setRevokedAt(Instant.now());
        return issueTokens(user);
    }

    @Transactional
    public void logout(String rawToken) {
        refreshTokens.findByTokenHash(sha256(rawToken)).ifPresent(t -> {
            if (!t.isRevoked()) {
                t.setRevokedAt(Instant.now());
            }
        });
    }

    @Transactional
    public void revokeAllSessions(User user) {
        refreshTokens.revokeAllForUser(user.getId(), Instant.now());
        user.bumpTokenVersion();
    }

    private AuthResponse issueTokens(User user) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String raw = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);

        RefreshToken token = new RefreshToken();
        token.setUser(user);
        token.setTokenHash(sha256(raw));
        token.setExpiresAt(Instant.now().plus(props.jwt().refreshTokenTtl()));
        refreshTokens.save(token);

        return new AuthResponse(jwtService.createAccessToken(user), raw, "Bearer",
                jwtService.accessTokenTtlSeconds(), UserDto.from(user));
    }

    /** Housekeeping: drop refresh tokens that expired more than a day ago. */
    @Scheduled(cron = "0 15 3 * * *")
    @Transactional
    public void purgeExpiredTokens() {
        int n = refreshTokens.deleteExpiredBefore(Instant.now().minus(Duration.ofDays(1)));
        if (n > 0) {
            log.info("Purged {} expired refresh tokens", n);
        }
    }

    private String dummyHash() {
        if (dummyHash == null) {
            dummyHash = passwordEncoder.encode("dummy-" + RANDOM.nextLong());
        }
        return dummyHash;
    }

    static String sha256(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
