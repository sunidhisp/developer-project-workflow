package com.devflow.dto;

import com.devflow.domain.*;
import com.devflow.dto.ProjectDtos.LabelDto;
import com.devflow.dto.UserDtos.UserSummary;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Set;

public final class TaskDtos {

    private TaskDtos() {
    }

    public record CreateTaskRequest(@NotNull Long projectId,
                                    TaskType type,
                                    @NotBlank @Size(max = 200) String title,
                                    @Size(max = 10000) String description,
                                    Priority priority,
                                    Severity severity,
                                    @Size(max = 5000) String reproductionSteps,
                                    @Size(max = 500) String environment,
                                    Long assigneeId,
                                    LocalDate dueDate,
                                    @Size(max = 20) Set<Long> labelIds) {
    }

    public record UpdateTaskRequest(@NotBlank @Size(max = 200) String title,
                                    @Size(max = 10000) String description,
                                    @NotNull TaskStatus status,
                                    @NotNull Priority priority,
                                    Severity severity,
                                    @Size(max = 5000) String reproductionSteps,
                                    @Size(max = 500) String environment,
                                    Long assigneeId,
                                    LocalDate dueDate,
                                    @Size(max = 20) Set<Long> labelIds,
                                    @NotNull @PositiveOrZero Long version) {
    }

    public record MoveTaskRequest(@NotNull TaskStatus status, Long beforeTaskId, Long afterTaskId,
                                  @NotNull @PositiveOrZero Long version) {
    }

    public record TaskDto(Long id, Long projectId, String projectName, TaskType type, String title, String description,
                          TaskStatus status, Priority priority, Severity severity, String reproductionSteps,
                          String environment, UserSummary assignee, UserSummary reporter, LocalDate dueDate,
                          boolean overdue, double position, List<LabelDto> labels, long commentCount,
                          AnalysisStatus latestAnalysisStatus, long version, Instant createdAt, Instant updatedAt) {
    }

    public record BoardResponse(Map<TaskStatus, List<TaskDto>> columns) {
    }

    public record SimilarTask(Long id, String title, String type, String status, double similarity) {
    }

    /** Filters for the task list and board. All optional. */
    public record TaskFilter(TaskStatus status, Priority priority, TaskType type, Long assigneeId,
                             Long labelId, String q, Boolean overdue) {
    }
}
