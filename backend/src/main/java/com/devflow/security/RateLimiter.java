package com.devflow.security;

import com.devflow.exception.ApiException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Simple in-memory fixed-window rate limiter.
 * Good enough for a single backend instance; with several instances this should move to Redis.
 */
@Component
public class RateLimiter {

    private record Window(long startMillis, long lengthMillis, AtomicInteger count) {
    }

    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    /** Throws 429 if {@code key} has already been used {@code limit} times in the current window. */
    public void check(String key, int limit, Duration window, String message) {
        if (!tryAcquire(key, limit, window)) {
            throw ApiException.tooManyRequests(message);
        }
    }

    public boolean tryAcquire(String key, int limit, Duration window) {
        long now = System.currentTimeMillis();
        long length = window.toMillis();
        Window w = windows.compute(key, (k, existing) ->
                existing == null || now - existing.startMillis() >= existing.lengthMillis()
                        ? new Window(now, length, new AtomicInteger())
                        : existing);
        return w.count().incrementAndGet() <= limit;
    }

    /** Forget a key, e.g. after a successful login. */
    public void reset(String key) {
        windows.remove(key);
    }

    @Scheduled(fixedDelay = 60_000)
    void evictExpired() {
        long now = System.currentTimeMillis();
        windows.entrySet().removeIf(e -> now - e.getValue().startMillis() >= e.getValue().lengthMillis());
    }
}
