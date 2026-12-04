package com.devflow.service;

import com.devflow.domain.Priority;
import com.devflow.domain.Severity;
import com.devflow.dto.AnalysisDtos.AiAnalyzeResponse;
import com.devflow.exception.ApiException;
import org.junit.jupiter.api.Test;

import java.util.Collections;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** The backend re-validates AI output even though the AI service already did. */
class AiClientValidationTest {

    @Test
    void acceptsValidResponseAndNormalisesLabels() {
        var r = new AiAnalyzeResponse("Login fails", "high", "CRITICAL",
                List.of("Auth", "backend", "backend", "bad label!", "x".repeat(40)),
                List.of("Check logs"), List.of("Browser"), "model-x", false);
        AiClient.Suggestion s = AiClient.validate(r);
        assertThat(s.severity()).isEqualTo(Severity.HIGH);
        assertThat(s.priority()).isEqualTo(Priority.CRITICAL);
        assertThat(s.labels()).containsExactly("auth", "backend");
    }

    @Test
    void rejectsUnknownEnum() {
        var r = new AiAnalyzeResponse("s", "EXTREME", "HIGH", List.of(), List.of(), List.of(), "m", false);
        assertThatThrownBy(() -> AiClient.validate(r)).isInstanceOf(ApiException.class)
                .hasMessageContaining("unavailable");
    }

    @Test
    void rejectsNullResponse() {
        assertThatThrownBy(() -> AiClient.validate(null)).isInstanceOf(ApiException.class);
    }

    @Test
    void capsListsAndStripsControlCharacters() {
        var many = Collections.nCopies(10, "step\u0007");
        var r = new AiAnalyzeResponse("sum\u0000mary", "LOW", "LOW", List.of(), many, many, "m", true);
        AiClient.Suggestion s = AiClient.validate(r);
        assertThat(s.suggestions()).hasSize(5).allMatch(x -> x.equals("step"));
        assertThat(s.summary()).isEqualTo("summary");
        assertThat(s.injectionSuspected()).isTrue();
    }
}
