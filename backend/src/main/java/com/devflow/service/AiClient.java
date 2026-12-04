package com.devflow.service;

import com.devflow.domain.Priority;
import com.devflow.domain.Severity;
import com.devflow.dto.AnalysisDtos.AiAnalyzeRequest;
import com.devflow.dto.AnalysisDtos.AiAnalyzeResponse;
import com.devflow.exception.ApiException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Calls the internal Python AI service and re-validates its answer. The AI service validates too,
 * but the backend never trusts data that crossed a network boundary.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AiClient {

    static final String UNAVAILABLE = "AI analysis is unavailable right now. You can set severity and priority manually.";
    private static final Pattern LABEL = Pattern.compile("^[a-z0-9][a-z0-9-]{0,29}$");
    private static final Pattern CONTROL_CHARS = Pattern.compile("[\\p{Cntrl}&&[^\\n\\t]]");

    private final RestClient aiRestClient;

    public record Suggestion(String summary, Severity severity, Priority priority, List<String> labels,
                             List<String> suggestions, List<String> missingInformation, String model,
                             boolean injectionSuspected) {
    }

    public Suggestion analyze(AiAnalyzeRequest request) {
        AiAnalyzeResponse raw;
        try {
            raw = aiRestClient.post().uri("/analyze")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(AiAnalyzeResponse.class);
        } catch (ResourceAccessException e) {
            log.warn("ai_call_failed reason=timeout_or_unreachable");
            throw ApiException.aiUnavailable(UNAVAILABLE);
        } catch (RestClientResponseException e) {
            log.warn("ai_call_failed reason=http_{}", e.getStatusCode().value());
            throw ApiException.aiUnavailable(UNAVAILABLE);
        } catch (RestClientException e) {
            log.warn("ai_call_failed reason=bad_response");
            throw ApiException.aiUnavailable(UNAVAILABLE);
        }
        return validate(raw);
    }

    /** Strict whitelist validation of the AI response. Anything off-contract is rejected or dropped. */
    static Suggestion validate(AiAnalyzeResponse r) {
        if (r == null) {
            throw ApiException.aiUnavailable(UNAVAILABLE);
        }
        Severity severity = parseEnum(Severity.class, r.severity());
        Priority priority = parseEnum(Priority.class, r.priority());
        if (severity == null || priority == null) {
            log.warn("ai_response_rejected reason=invalid_enum");
            throw ApiException.aiUnavailable(UNAVAILABLE);
        }
        LinkedHashSet<String> labels = new LinkedHashSet<>();
        if (r.labels() != null) {
            for (String l : r.labels()) {
                String norm = l == null ? "" : l.trim().toLowerCase(Locale.ROOT);
                if (LABEL.matcher(norm).matches() && labels.size() < 5) {
                    labels.add(norm);
                }
            }
        }
        return new Suggestion(clean(r.summary(), 200), severity, priority, new ArrayList<>(labels),
                cleanList(r.suggestions()), cleanList(r.missingInformation()), clean(r.model(), 100),
                Boolean.TRUE.equals(r.injectionSuspected()));
    }

    private static <E extends Enum<E>> E parseEnum(Class<E> type, String value) {
        if (value == null) {
            return null;
        }
        try {
            return Enum.valueOf(type, value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static List<String> cleanList(List<String> items) {
        if (items == null) {
            return List.of();
        }
        return items.stream().map(s -> clean(s, 200)).filter(s -> s != null && !s.isBlank()).limit(5).toList();
    }

    private static String clean(String s, int max) {
        if (s == null) {
            return null;
        }
        String c = CONTROL_CHARS.matcher(s).replaceAll("").trim();
        return c.length() > max ? c.substring(0, max) : c;
    }
}
