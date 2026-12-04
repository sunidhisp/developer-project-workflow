package com.devflow.security;

import com.devflow.config.AppProperties;
import com.devflow.domain.User;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

/**
 * Issues and verifies short-lived HS256 access tokens.
 * Claims: sub = user id, tv = token version (bumped on password change / suspension), typ = "access".
 */
@Service
public class JwtService {

    private final SecretKey key;
    private final AppProperties.Jwt cfg;

    public JwtService(AppProperties props) {
        this.cfg = props.jwt();
        String secret = cfg.secret();
        if (secret == null || secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("JWT_SECRET must be set and at least 32 bytes long");
        }
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    public String createAccessToken(User user) {
        Instant now = Instant.now();
        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .issuer(cfg.issuer())
                .subject(String.valueOf(user.getId()))
                .claim("tv", user.getTokenVersion())
                .claim("typ", "access")
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(cfg.accessTokenTtl())))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    /**
     * Verifies signature, algorithm (only HS256 with our key is accepted — "alg: none" is rejected),
     * issuer and expiry. Throws {@link io.jsonwebtoken.ExpiredJwtException} or {@link JwtException}.
     */
    public Claims parse(String token) throws JwtException {
        Claims claims = Jwts.parser()
                .verifyWith(key)
                .requireIssuer(cfg.issuer())
                .clockSkewSeconds(30)
                .build()
                .parseSignedClaims(token)
                .getPayload();
        if (!"access".equals(claims.get("typ", String.class))) {
            throw new JwtException("Wrong token type");
        }
        return claims;
    }

    public long accessTokenTtlSeconds() {
        return cfg.accessTokenTtl().toSeconds();
    }
}
