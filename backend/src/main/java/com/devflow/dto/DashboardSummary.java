package com.devflow.dto;

import com.devflow.domain.Priority;
import com.devflow.domain.TaskStatus;

import java.util.List;
import java.util.Map;

public record DashboardSummary(long totalProjects, long activeProjects, long totalTasks, long completedTasks,
                               long pendingTasks, long overdueTasks, Map<TaskStatus, Long> tasksByStatus,
                               Map<Priority, Long> tasksByPriority, List<Workload> workload,
                               List<ProjectCompletion> projectCompletion) {

    public record Workload(Long userId, String username, String fullName, long open, long inProgress, long completed) {
    }

    public record ProjectCompletion(Long projectId, String name, long total, long completed, int completionPercent) {
    }
}
