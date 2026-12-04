package com.devflow.service;

import com.devflow.domain.*;
import com.devflow.dto.ActivityDto;
import com.devflow.dto.PageResponse;
import com.devflow.dto.TaskDtos.*;
import com.devflow.exception.ApiException;
import com.devflow.repository.*;
import com.devflow.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Tasks and bugs. Permission rules:
 * <ul>
 *   <li>any member: create, edit content/status/labels/bug fields, assign to self or unassign self</li>
 *   <li>manager only: assign to someone else, change priority or due date of an existing task, delete any task</li>
 *   <li>reporter: may delete their own task</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
public class TaskService {

    private final TaskRepository tasks;
    private final LabelRepository labels;
    private final ProjectMemberRepository members;
    private final ActivityLogRepository activityLogs;
    private final ProjectAccessService access;
    private final ActivityService activity;
    private final UserService userService;
    private final TaskMapper mapper;

    // ------------------------------------------------------------------ reads

    /** Loads a task and checks the caller can read its project. Non-members get 404. */
    public Task loadReadable(Long taskId, AuthenticatedUser user) {
        Task task = tasks.findById(taskId).orElseThrow(() -> ApiException.notFound("Task"));
        access.read(task.getProject().getId(), user);
        return task;
    }

    @Transactional(readOnly = true)
    public TaskDto get(Long taskId, AuthenticatedUser user) {
        return mapper.toDto(loadReadable(taskId, user));
    }

    @Transactional(readOnly = true)
    public PageResponse<TaskDto> list(Long projectId, TaskFilter filter, int page, int size, AuthenticatedUser user) {
        access.read(projectId, user);
        Page<Task> result = tasks.findAll(TaskSpecifications.forProject(projectId, filter),
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt", "id")));
        List<TaskDto> dtos = mapper.toDtos(result.getContent());
        return new PageResponse<>(dtos, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public BoardResponse board(Long projectId, TaskFilter filter, AuthenticatedUser user) {
        access.read(projectId, user);
        TaskFilter boardFilter = new TaskFilter(null, filter.priority(), filter.type(), filter.assigneeId(),
                filter.labelId(), filter.q(), null);
        List<Task> all = tasks.findAll(TaskSpecifications.forProject(projectId, boardFilter),
                Sort.by("position", "id"));
        Map<TaskStatus, List<TaskDto>> columns = new EnumMap<>(TaskStatus.class);
        for (TaskStatus s : TaskStatus.values()) {
            columns.put(s, new ArrayList<>());
        }
        mapper.toDtos(all).forEach(dto -> columns.get(dto.status()).add(dto));
        return new BoardResponse(columns);
    }

    @Transactional(readOnly = true)
    public List<TaskDto> myTasks(TaskStatus status, AuthenticatedUser user) {
        return mapper.toDtos(tasks.findAssignedTo(user.id(), status));
    }

    @Transactional(readOnly = true)
    public List<ActivityDto> history(Long taskId, AuthenticatedUser user) {
        loadReadable(taskId, user);
        return activityLogs.findByTaskIdOrderByCreatedAtAscIdAsc(taskId).stream().map(ActivityDto::from).toList();
    }

    @Transactional(readOnly = true)
    public List<SimilarTask> similar(Long taskId, AuthenticatedUser user) {
        Task task = loadReadable(taskId, user);
        return tasks.findSimilar(task.getProject().getId(), task.getId(), task.getTitle()).stream()
                .map(r -> new SimilarTask(r.getId(), r.getTitle(), r.getType(), r.getStatus(),
                        Math.round(r.getSimilarity() * 100) / 100.0))
                .toList();
    }

    // ------------------------------------------------------------------ writes

    @Transactional
    public TaskDto create(CreateTaskRequest req, TaskType forcedType, AuthenticatedUser current) {
        ProjectAccess a = access.memberForWrite(req.projectId(), current);
        User actor = userService.load(current.id());
        TaskType type = forcedType != null ? forcedType : (req.type() == null ? TaskType.TASK : req.type());

        if (req.dueDate() != null && req.dueDate().isBefore(LocalDate.now())) {
            throw ApiException.badRequest("Due date cannot be in the past");
        }

        Task t = new Task();
        t.setProject(a.project());
        t.setType(type);
        t.setTitle(req.title().trim());
        t.setDescription(TextUtils.trimToNull(req.description()));
        t.setPriority(req.priority() == null ? Priority.MEDIUM : req.priority());
        t.setStatus(TaskStatus.TODO);
        t.setReporter(actor);
        t.setDueDate(req.dueDate());
        applyBugFields(t, req.severity(), req.reproductionSteps(), req.environment());
        if (req.assigneeId() != null) {
            t.setAssignee(resolveAssignee(a, current, req.assigneeId()));
        }
        t.setLabels(resolveLabels(a.project().getId(), req.labelIds()));
        t.setPosition(tasks.maxPosition(a.project().getId(), TaskStatus.TODO) + BoardPositioning.GAP);
        tasks.save(t);

        activity.log(a.project(), t, actor, ActivityAction.TASK_CREATED, "type", null, type);
        if (t.getAssignee() != null) {
            activity.log(a.project(), t, actor, ActivityAction.ASSIGNEE_CHANGED, "assignee", null,
                    t.getAssignee().getUsername());
        }
        return mapper.toDto(t);
    }

    @Transactional
    public TaskDto update(Long taskId, UpdateTaskRequest req, AuthenticatedUser current) {
        Task t = tasks.findById(taskId).orElseThrow(() -> ApiException.notFound("Task"));
        ProjectAccess a = access.memberForWrite(t.getProject().getId(), current);
        checkVersion(t, req.version());
        User actor = userService.load(current.id());
        Project p = a.project();

        // --- manager-only fields
        if (req.priority() != t.getPriority()) {
            requireManager(a, "change priority");
            activity.log(p, t, actor, ActivityAction.PRIORITY_CHANGED, "priority", t.getPriority(), req.priority());
            t.setPriority(req.priority());
        }
        if (!Objects.equals(req.dueDate(), t.getDueDate())) {
            requireManager(a, "change the due date");
            activity.log(p, t, actor, ActivityAction.DUE_DATE_CHANGED, "dueDate", t.getDueDate(), req.dueDate());
            t.setDueDate(req.dueDate());
        }
        Long oldAssigneeId = t.getAssignee() == null ? null : t.getAssignee().getId();
        if (!Objects.equals(req.assigneeId(), oldAssigneeId)) {
            // Members may only take an unassigned task or drop their own; touching anyone else needs a manager.
            boolean takesFromSomeoneElse = oldAssigneeId != null && !oldAssigneeId.equals(current.id());
            if (takesFromSomeoneElse) {
                requireManager(a, "reassign a task that belongs to someone else");
            }
            User newAssignee = req.assigneeId() == null ? null : resolveAssignee(a, current, req.assigneeId());
            activity.log(p, t, actor, ActivityAction.ASSIGNEE_CHANGED, "assignee",
                    t.getAssignee() == null ? null : t.getAssignee().getUsername(),
                    newAssignee == null ? null : newAssignee.getUsername());
            t.setAssignee(newAssignee);
        }

        // --- member fields
        if (req.status() != t.getStatus()) {
            activity.log(p, t, actor, ActivityAction.STATUS_CHANGED, "status", t.getStatus(), req.status());
            moveToColumnEnd(t, req.status());
        }
        if (t.isBug() && req.severity() != t.getSeverity()) {
            activity.log(p, t, actor, ActivityAction.SEVERITY_CHANGED, "severity", t.getSeverity(), req.severity());
        }
        applyBugFields(t, req.severity(), req.reproductionSteps(), req.environment());

        Set<Label> newLabels = resolveLabels(p.getId(), req.labelIds());
        if (!labelIds(newLabels).equals(labelIds(t.getLabels()))) {
            activity.log(p, t, actor, ActivityAction.LABELS_CHANGED, "labels", labelNames(t.getLabels()), labelNames(newLabels));
            t.setLabels(newLabels);
        }

        String newTitle = req.title().trim();
        String newDescription = TextUtils.trimToNull(req.description());
        if (!newTitle.equals(t.getTitle()) || !Objects.equals(newDescription, t.getDescription())) {
            t.setTitle(newTitle);
            t.setDescription(newDescription);
            activity.log(p, t, actor, ActivityAction.TASK_UPDATED, "content", null, null);
        }
        tasks.flush();   // bump @Version now so the response carries the new version
        return mapper.toDto(t);
    }

    /** Drag-and-drop: change column and/or order. */
    @Transactional
    public TaskDto move(Long taskId, MoveTaskRequest req, AuthenticatedUser current) {
        Task t = tasks.findById(taskId).orElseThrow(() -> ApiException.notFound("Task"));
        ProjectAccess a = access.memberForWrite(t.getProject().getId(), current);
        checkVersion(t, req.version());
        Long projectId = a.project().getId();

        Task above = neighbour(req.beforeTaskId(), t, projectId, req.status());
        Task below = neighbour(req.afterTaskId(), t, projectId, req.status());
        if (above != null && below != null && above.getPosition() >= below.getPosition()) {
            throw ApiException.conflict("Board changed while you were dragging. Reload and try again.");
        }
        if (BoardPositioning.needsRebalance(pos(above), pos(below))) {
            rebalance(projectId, req.status(), t);
        }
        double max = tasks.maxPosition(projectId, req.status());
        t.setPosition(BoardPositioning.between(pos(above), pos(below), max));

        if (req.status() != t.getStatus()) {
            activity.log(a.project(), t, userService.load(current.id()), ActivityAction.STATUS_CHANGED,
                    "status", t.getStatus(), req.status());
            t.setStatus(req.status());
        }
        tasks.flush();
        return mapper.toDto(t);
    }

    @Transactional
    public void delete(Long taskId, AuthenticatedUser current) {
        Task t = tasks.findById(taskId).orElseThrow(() -> ApiException.notFound("Task"));
        ProjectAccess a = access.memberForWrite(t.getProject().getId(), current);
        boolean isReporter = t.getReporter() != null && t.getReporter().getId().equals(current.id());
        if (!a.isManager() && !isReporter) {
            throw ApiException.forbidden("Only a project manager or the reporter can delete this task");
        }
        User actor = userService.load(current.id());
        String title = t.getTitle();
        tasks.delete(t);
        tasks.flush();
        activity.log(a.project(), null, actor, ActivityAction.TASK_DELETED, "title", title, null);
    }

    // ------------------------------------------------------------------ helpers

    private void checkVersion(Task t, Long version) {
        if (version == null || version != t.getVersion()) {
            throw ApiException.conflict("This task was modified by someone else. Reload and try again.");
        }
    }

    private void requireManager(ProjectAccess a, String action) {
        if (!a.isManager()) {
            throw ApiException.forbidden("Only project managers can " + action);
        }
    }

    /** Members may assign only themselves; managers may assign any project member. */
    private User resolveAssignee(ProjectAccess a, AuthenticatedUser current, Long assigneeId) {
        if (!assigneeId.equals(current.id()) && !a.isManager()) {
            throw ApiException.forbidden("Only project managers can assign tasks to other people");
        }
        ProjectMember m = members.findByProjectIdAndUserId(a.project().getId(), assigneeId)
                .orElseThrow(() -> ApiException.badRequest("Assignee must be a member of this project"));
        return m.getUser();
    }

    /** Label ids must belong to this project — ids from another project are rejected. */
    private Set<Label> resolveLabels(Long projectId, Set<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return new HashSet<>();
        }
        List<Label> found = labels.findByProjectIdAndIdIn(projectId, ids);
        if (found.size() != ids.size()) {
            throw ApiException.badRequest("One or more labels do not belong to this project");
        }
        return new HashSet<>(found);
    }

    private void applyBugFields(Task t, Severity severity, String steps, String environment) {
        if (t.isBug()) {
            t.setSeverity(severity);
            t.setReproductionSteps(TextUtils.trimToNull(steps));
            t.setEnvironment(TextUtils.trimToNull(environment));
        } else {
            t.setSeverity(null);
            t.setReproductionSteps(null);
            t.setEnvironment(TextUtils.trimToNull(environment));
        }
    }

    private void moveToColumnEnd(Task t, TaskStatus status) {
        t.setPosition(tasks.maxPosition(t.getProject().getId(), status) + BoardPositioning.GAP);
        t.setStatus(status);
    }

    private Task neighbour(Long id, Task moving, Long projectId, TaskStatus status) {
        if (id == null) {
            return null;
        }
        if (id.equals(moving.getId())) {
            throw ApiException.badRequest("A task cannot be its own neighbour");
        }
        Task n = tasks.findById(id).orElseThrow(() -> ApiException.conflict("Board changed. Reload and try again."));
        if (!n.getProject().getId().equals(projectId) || n.getStatus() != status) {
            throw ApiException.conflict("Board changed while you were dragging. Reload and try again.");
        }
        return n;
    }

    private void rebalance(Long projectId, TaskStatus status, Task moving) {
        double p = BoardPositioning.GAP;
        for (Task t : tasks.findByProjectIdAndStatusOrderByPositionAsc(projectId, status)) {
            if (!t.getId().equals(moving.getId())) {
                t.setPosition(p);
                p += BoardPositioning.GAP;
            }
        }
        tasks.flush();
    }

    private static Double pos(Task t) {
        return t == null ? null : t.getPosition();
    }

    private static Set<Long> labelIds(Set<Label> labels) {
        return labels.stream().map(Label::getId).collect(Collectors.toSet());
    }

    private static String labelNames(Set<Label> labels) {
        return labels.stream().map(Label::getName).sorted().collect(Collectors.joining(", "));
    }
}
