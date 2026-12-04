package com.devflow.dto;

import com.devflow.domain.AnalysisStatus;
import com.devflow.domain.Priority;
import com.devflow.domain.Severity;
import com.devflow.dto.TaskDtos.TaskDto;
import com.devflow.dto.UserDtos.UserSummary;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class AnalysisDtos {

    private AnalysisDtos() {
    }

    public record SuggestedLabel(String name, boolean existing) {
    }

    public record AnalysisDto(Long id, Long taskId, AnalysisStatus status, String summary,
                              Severity suggestedSeverity, Priority suggestedPriority,
                              List<SuggestedLabel> suggestedLabels, List<String> suggestions,
                              List<String> missingInformation, String model, boolean cached, Instant createdAt,
                              UserSummary reviewedBy, Instant reviewedAt, String reviewNote,
                              List<String> acceptedFields) {
    }

    public record ApproveAnalysisRequest(@NotNull Long analysisId, boolean acceptSeverity, boolean acceptPriority,
                                         @Size(max = 5) List<@Size(max = 30) String> acceptedLabels) {
    }

    public record RejectAnalysisRequest(@NotNull Long analysisId, @Size(max = 500) String reason) {
    }

    public record ApproveAnalysisResponse(AnalysisDto analysis, TaskDto task) {
    }

    /** Body sent to the internal AI service (snake_case on the wire). */
    public record AiAnalyzeRequest(String title, String description,
                                   @com.fasterxml.jackson.annotation.JsonProperty("reproduction_steps") String reproductionSteps,
                                   String environment,
                                   @com.fasterxml.jackson.annotation.JsonProperty("existing_labels") List<String> existingLabels) {
    }

    /** Raw AI service response. Treated as untrusted and re-validated before use. */
    public record AiAnalyzeResponse(String summary, String severity, String priority, List<String> labels,
                                    List<String> suggestions,
                                    @com.fasterxml.jackson.annotation.JsonProperty("missing_information") List<String> missingInformation,
                                    String model,
                                    @com.fasterxml.jackson.annotation.JsonProperty("injection_suspected") Boolean injectionSuspected) {
    }
}
