package com.devflow.web;

import com.devflow.config.AppProperties;
import com.devflow.dto.AuthDtos.*;
import com.devflow.security.RateLimiter;
import com.devflow.service.AuthService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.util.Locale;

@Tag(name = "Auth")
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final RateLimiter rateLimiter;
    private final AppProperties props;

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public AuthResponse register(@Valid @RequestBody RegisterRequest req, HttpServletRequest http) {
        rateLimiter.check("register:" + ClientIp.of(http), props.rateLimit().registerPerIpPerHour(), Duration.ofHours(1),
                "Too many sign-ups from this address. Try again later.");
        return authService.register(req);
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req, HttpServletRequest http) {
        String ipKey = "login-ip:" + ClientIp.of(http);
        String accountKey = "login-account:" + req.usernameOrEmail().trim().toLowerCase(Locale.ROOT);
        rateLimiter.check(ipKey, props.rateLimit().loginPerIpPerMinute(), Duration.ofMinutes(1),
                "Too many login attempts. Try again in a minute.");
        rateLimiter.check(accountKey, props.rateLimit().loginPerAccountPer15min(), Duration.ofMinutes(15),
                "Too many login attempts for this account. Try again in 15 minutes.");
        AuthResponse response = authService.login(req);
        rateLimiter.reset(accountKey);
        return response;
    }

    @PostMapping("/refresh")
    public AuthResponse refresh(@Valid @RequestBody RefreshRequest req, HttpServletRequest http) {
        rateLimiter.check("refresh:" + ClientIp.of(http), props.rateLimit().refreshPerIpPerMinute(), Duration.ofMinutes(1),
                "Too many requests. Try again in a minute.");
        return authService.refresh(req.refreshToken());
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@Valid @RequestBody RefreshRequest req) {
        authService.logout(req.refreshToken());
    }
}
