package com.devflow.service;

import com.devflow.domain.AnalysisStatus;
import com.devflow.domain.Label;
import com.devflow.domain.Task;
import com.devflow.dto.ProjectDtos.LabelDto;
import com.devflow.dto.TaskDtos.TaskDto;
import com.devflow.dto.UserDtos.UserSummary;
import com.devflow.repository.AiAnalysisRepository;
import com.devflow.repository.CommentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Entity -> DTO. Comment counts and analysis status are fetched in one query per batch (no N+1). */
@Component
@RequiredArgsConstructor
public class TaskMapper {

    private final CommentRepository comments;
    private final AiAnalysisRepository analyses;

    public TaskDto toDto(Task t) {
        return toDtos(List.of(t)).get(0);
    }

    public List<TaskDto> toDtos(List<Task> tasks) {
        if (tasks.isEmpty()) {
            return List.of();
        }
        List<Long> ids = tasks.stream().map(Task::getId).toList();
        Map<Long, Long> commentCounts = new HashMap<>();
        comments.countByTaskIds(ids).forEach(r -> commentCounts.put((Long) r[0], (Long) r[1]));
        Map<Long, AnalysisStatus> analysisStatus = new HashMap<>();
        analyses.latestStatusByTaskIds(ids).forEach(r -> analysisStatus.put((Long) r[0], (AnalysisStatus) r[1]));
        return tasks.stream().map(t -> map(t, commentCounts.getOrDefault(t.getId(), 0L), analysisStatus.get(t.getId())))
                .toList();
    }

    private TaskDto map(Task t, long commentCount, AnalysisStatus analysisStatus) {
        List<LabelDto> labels = t.getLabels().stream()
                .sorted(Comparator.comparing(Label::getName))
                .map(LabelDto::from).toList();
        return new TaskDto(t.getId(), t.getProject().getId(), t.getProject().getName(), t.getType(), t.getTitle(),
                t.getDescription(), t.getStatus(), t.getPriority(), t.getSeverity(), t.getReproductionSteps(),
                t.getEnvironment(), UserSummary.from(t.getAssignee()), UserSummary.from(t.getReporter()),
                t.getDueDate(), t.isOverdue(), t.getPosition(), labels, commentCount, analysisStatus,
                t.getVersion(), t.getCreatedAt(), t.getUpdatedAt());
    }
}
