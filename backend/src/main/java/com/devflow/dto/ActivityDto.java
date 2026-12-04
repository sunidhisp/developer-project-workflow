package com.devflow.dto;

import com.devflow.domain.ActivityAction;
import com.devflow.domain.ActivityLog;
import com.devflow.dto.UserDtos.UserSummary;

import java.time.Instant;

public record ActivityDto(Long id, Long projectId, Long taskId, String taskTitle, UserSummary actor,
                          ActivityAction action, String field, String oldValue, String newValue, Instant createdAt) {

    public static ActivityDto from(ActivityLog a) {
        return new ActivityDto(a.getId(),
                a.getProject() == null ? null : a.getProject().getId(),
                a.getTask() == null ? null : a.getTask().getId(),
                a.getTaskTitle(), UserSummary.from(a.getActor()), a.getAction(), a.getField(),
                a.getOldValue(), a.getNewValue(), a.getCreatedAt());
    }
}
