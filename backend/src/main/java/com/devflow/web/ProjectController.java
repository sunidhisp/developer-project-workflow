package com.devflow.web;

import com.devflow.domain.Priority;
import com.devflow.domain.TaskStatus;
import com.devflow.domain.TaskType;
import com.devflow.dto.ActivityDto;
import com.devflow.dto.PageResponse;
import com.devflow.dto.ProjectDtos.*;
import com.devflow.dto.TaskDtos.BoardResponse;
import com.devflow.dto.TaskDtos.TaskDto;
import com.devflow.dto.TaskDtos.TaskFilter;
import com.devflow.security.AuthenticatedUser;
import com.devflow.service.ProjectService;
import com.devflow.service.TaskService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Projects")
@RestController
@RequestMapping("/api/projects")
@RequiredArgsConstructor
public class ProjectController {

    private final ProjectService projectService;
    private final TaskService taskService;

    @GetMapping
    public List<ProjectSummary> list(@AuthenticationPrincipal AuthenticatedUser user,
                                     @RequestParam(defaultValue = "false") boolean includeArchived) {
        return projectService.list(user, includeArchived);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ProjectDetail create(@AuthenticationPrincipal AuthenticatedUser user, @Valid @RequestBody ProjectRequest req) {
        return projectService.create(req, user);
    }

    @GetMapping("/{id}")
    public ProjectDetail get(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return projectService.get(id, user);
    }

    @PutMapping("/{id}")
    public ProjectDetail update(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                @Valid @RequestBody ProjectRequest req) {
        return projectService.update(id, req, user);
    }

    @PostMapping("/{id}/archive")
    public ProjectDetail archive(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return projectService.setArchived(id, true, user);
    }

    @PostMapping("/{id}/unarchive")
    public ProjectDetail unarchive(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return projectService.setArchived(id, false, user);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        projectService.delete(id, user);
    }

    // ---- members
    @PostMapping("/{id}/members")
    @ResponseStatus(HttpStatus.CREATED)
    public MemberDto addMember(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                               @Valid @RequestBody AddMemberRequest req) {
        return projectService.addMember(id, req, user);
    }

    @PutMapping("/{id}/members/{userId}")
    public MemberDto changeMemberRole(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                      @PathVariable Long userId, @Valid @RequestBody ChangeMemberRoleRequest req) {
        return projectService.changeMemberRole(id, userId, req.projectRole(), user);
    }

    @DeleteMapping("/{id}/members/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeMember(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                             @PathVariable Long userId) {
        projectService.removeMember(id, userId, user);
    }

    // ---- labels
    @PostMapping("/{id}/labels")
    @ResponseStatus(HttpStatus.CREATED)
    public LabelDto createLabel(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                @Valid @RequestBody LabelRequest req) {
        return projectService.createLabel(id, req, user);
    }

    @DeleteMapping("/{id}/labels/{labelId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteLabel(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                            @PathVariable Long labelId) {
        projectService.deleteLabel(id, labelId, user);
    }

    // ---- activity, tasks, board
    @GetMapping("/{id}/activity")
    public PageResponse<ActivityDto> activity(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                              @RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "20") int size) {
        return projectService.activity(id, user, Paging.page(page), Paging.size(size));
    }

    @GetMapping("/{id}/tasks")
    public PageResponse<TaskDto> tasks(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                       @RequestParam(required = false) TaskStatus status,
                                       @RequestParam(required = false) Priority priority,
                                       @RequestParam(required = false) TaskType type,
                                       @RequestParam(required = false) Long assigneeId,
                                       @RequestParam(required = false) Long labelId,
                                       @RequestParam(required = false) String q,
                                       @RequestParam(required = false) Boolean overdue,
                                       @RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "20") int size) {
        TaskFilter filter = new TaskFilter(status, priority, type, assigneeId, labelId, limit(q), overdue);
        return taskService.list(id, filter, Paging.page(page), Paging.size(size), user);
    }

    @GetMapping("/{id}/board")
    public BoardResponse board(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                               @RequestParam(required = false) Priority priority,
                               @RequestParam(required = false) TaskType type,
                               @RequestParam(required = false) Long assigneeId,
                               @RequestParam(required = false) Long labelId,
                               @RequestParam(required = false) String q) {
        return taskService.board(id, new TaskFilter(null, priority, type, assigneeId, labelId, limit(q), null), user);
    }

    private static String limit(String q) {
        return q == null ? null : (q.length() > 100 ? q.substring(0, 100) : q);
    }
}
