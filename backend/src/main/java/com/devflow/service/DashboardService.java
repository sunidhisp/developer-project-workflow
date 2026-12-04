package com.devflow.service;

import com.devflow.domain.Priority;
import com.devflow.domain.Project;
import com.devflow.domain.ProjectStatus;
import com.devflow.domain.TaskStatus;
import com.devflow.dto.DashboardSummary;
import com.devflow.dto.DashboardSummary.ProjectCompletion;
import com.devflow.dto.DashboardSummary.Workload;
import com.devflow.repository.ProjectRepository;
import com.devflow.repository.TaskRepository;
import com.devflow.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;

/** Aggregates are computed in SQL (GROUP BY), scoped to projects the caller can see. */
@Service
@RequiredArgsConstructor
public class DashboardService {

    private final ProjectRepository projects;
    private final TaskRepository tasks;
    private final ProjectAccessService access;

    @Transactional(readOnly = true)
    public DashboardSummary summary(Long projectId, AuthenticatedUser user) {
        List<Long> ids;
        if (projectId != null) {
            access.read(projectId, user);
            ids = List.of(projectId);
        } else {
            ids = user.isAdmin() ? projects.findAllIds() : projects.findIdsForMember(user.id());
        }

        Map<TaskStatus, Long> byStatus = new EnumMap<>(TaskStatus.class);
        Arrays.stream(TaskStatus.values()).forEach(s -> byStatus.put(s, 0L));
        Map<Priority, Long> byPriority = new EnumMap<>(Priority.class);
        Arrays.stream(Priority.values()).forEach(p -> byPriority.put(p, 0L));
        if (ids.isEmpty()) {
            return new DashboardSummary(0, 0, 0, 0, 0, 0, byStatus, byPriority, List.of(), List.of());
        }

        tasks.countByStatus(ids).forEach(r -> byStatus.put((TaskStatus) r[0], (Long) r[1]));
        tasks.countByPriority(ids).forEach(r -> byPriority.put((Priority) r[0], (Long) r[1]));
        long total = byStatus.values().stream().mapToLong(Long::longValue).sum();
        long done = byStatus.get(TaskStatus.DONE);
        long overdue = tasks.countOverdue(ids, LocalDate.now());

        Map<Long, long[]> wl = new LinkedHashMap<>();       // userId -> [open, inProgress, completed]
        Map<Long, String[]> names = new HashMap<>();
        for (Object[] r : tasks.workload(ids)) {
            Long uid = (Long) r[0];
            names.put(uid, new String[]{(String) r[1], (String) r[2]});
            long[] c = wl.computeIfAbsent(uid, k -> new long[3]);
            long n = (Long) r[4];
            switch ((TaskStatus) r[3]) {
                case DONE -> c[2] += n;
                case IN_PROGRESS, IN_REVIEW -> c[1] += n;
                default -> c[0] += n;
            }
        }
        List<Workload> workload = wl.entrySet().stream()
                .map(e -> new Workload(e.getKey(), names.get(e.getKey())[0], names.get(e.getKey())[1],
                        e.getValue()[0], e.getValue()[1], e.getValue()[2]))
                .sorted(Comparator.comparingLong((Workload w) -> w.open() + w.inProgress()).reversed())
                .toList();

        Map<Long, long[]> perProject = new HashMap<>();
        for (Object[] r : tasks.countByProjectAndStatus(ids)) {
            long[] c = perProject.computeIfAbsent((Long) r[0], k -> new long[2]);
            c[0] += (Long) r[2];
            if (r[1] == TaskStatus.DONE) {
                c[1] += (Long) r[2];
            }
        }
        List<Project> visible = projects.findAllById(ids);
        List<ProjectCompletion> completion = visible.stream()
                .map(p -> {
                    long[] c = perProject.getOrDefault(p.getId(), new long[2]);
                    return new ProjectCompletion(p.getId(), p.getName(), c[0], c[1], ProjectService.percent(c[1], c[0]));
                })
                .sorted(Comparator.comparing(ProjectCompletion::name))
                .toList();
        long active = visible.stream()
                .filter(p -> !p.isArchived() && p.getStatus() == ProjectStatus.IN_PROGRESS).count();

        return new DashboardSummary(visible.size(), active, total, done, total - done, overdue,
                byStatus, byPriority, workload, completion);
    }
}
