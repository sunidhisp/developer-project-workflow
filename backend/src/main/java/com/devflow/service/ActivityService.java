package com.devflow.service;

import com.devflow.domain.*;
import com.devflow.repository.ActivityLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Writes audit entries. MANDATORY propagation: it must run inside the caller's transaction,
 * so a change and its history row are committed (or rolled back) together.
 */
@Service
@RequiredArgsConstructor
public class ActivityService {

    private final ActivityLogRepository repository;

    @Transactional(propagation = Propagation.MANDATORY)
    public void log(Project project, Task task, User actor, ActivityAction action,
                    String field, Object oldValue, Object newValue) {
        ActivityLog entry = new ActivityLog();
        entry.setProject(project);
        entry.setTask(task);
        entry.setTaskTitle(task == null ? null : truncate(task.getTitle(), 200));
        entry.setActor(actor);
        entry.setAction(action);
        entry.setField(field);
        entry.setOldValue(truncate(oldValue == null ? null : oldValue.toString(), 500));
        entry.setNewValue(truncate(newValue == null ? null : newValue.toString(), 500));
        repository.save(entry);
    }

    @Transactional(propagation = Propagation.MANDATORY)
    public void log(Project project, Task task, User actor, ActivityAction action) {
        log(project, task, actor, action, null, null, null);
    }

    private static String truncate(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max);
    }
}
