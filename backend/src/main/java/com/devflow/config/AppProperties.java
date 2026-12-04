package com.devflow.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;
import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(Jwt jwt, Cors cors, Ai ai, RateLimit rateLimit, BootstrapAdmin bootstrapAdmin) {

    public record Jwt(String secret, Duration accessTokenTtl, Duration refreshTokenTtl, String issuer) {
    }

    public record Cors(List<String> allowedOrigins) {
    }

    public record Ai(String baseUrl, String internalApiKey, Duration connectTimeout, Duration readTimeout) {
    }

    public record RateLimit(int loginPerIpPerMinute, int loginPerAccountPer15min, int registerPerIpPerHour,
                            int refreshPerIpPerMinute, int analyzePerUserPerMinute) {
    }

    public record BootstrapAdmin(String username, String email, String password) {
    }
}
