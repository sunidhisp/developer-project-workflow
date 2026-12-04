package com.devflow.web;

import com.devflow.domain.TaskStatus;
import com.devflow.domain.TaskType;
import com.devflow.dto.ActivityDto;
import com.devflow.dto.CommentDtos.CommentDto;
import com.devflow.dto.CommentDtos.CommentRequest;
import com.devflow.dto.TaskDtos.*;
import com.devflow.security.AuthenticatedUser;
import com.devflow.service.CommentService;
import com.devflow.service.TaskService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Tasks")
@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class TaskController {

    private final TaskService taskService;
    private final CommentService commentService;

    @GetMapping("/tasks/my")
    public List<TaskDto> myTasks(@AuthenticationPrincipal AuthenticatedUser user,
                                 @RequestParam(required = false) TaskStatus status) {
        return taskService.myTasks(status, user);
    }

    @PostMapping("/tasks")
    @ResponseStatus(HttpStatus.CREATED)
    public TaskDto create(@AuthenticationPrincipal AuthenticatedUser user, @Valid @RequestBody CreateTaskRequest req) {
        return taskService.create(req, null, user);
    }

    /** Convenience alias from the original spec: reporting an issue creates a task of type BUG. */
    @PostMapping("/issues")
    @ResponseStatus(HttpStatus.CREATED)
    public TaskDto reportBug(@AuthenticationPrincipal AuthenticatedUser user, @Valid @RequestBody CreateTaskRequest req) {
        return taskService.create(req, TaskType.BUG, user);
    }

    @GetMapping("/tasks/{id}")
    public TaskDto get(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return taskService.get(id, user);
    }

    @PutMapping("/tasks/{id}")
    public TaskDto update(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                          @Valid @RequestBody UpdateTaskRequest req) {
        return taskService.update(id, req, user);
    }

    @PatchMapping("/tasks/{id}/move")
    public TaskDto move(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                        @Valid @RequestBody MoveTaskRequest req) {
        return taskService.move(id, req, user);
    }

    @DeleteMapping("/tasks/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        taskService.delete(id, user);
    }

    @GetMapping("/tasks/{id}/activity")
    public List<ActivityDto> activity(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return taskService.history(id, user);
    }

    @GetMapping("/tasks/{id}/similar")
    public List<SimilarTask> similar(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return taskService.similar(id, user);
    }

    // ---- comments
    @GetMapping("/tasks/{id}/comments")
    public List<CommentDto> comments(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return commentService.list(id, user);
    }

    @PostMapping("/tasks/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    public CommentDto addComment(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                 @Valid @RequestBody CommentRequest req) {
        return commentService.add(id, req.body(), user);
    }

    @PutMapping("/comments/{id}")
    public CommentDto editComment(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                  @Valid @RequestBody CommentRequest req) {
        return commentService.edit(id, req.body(), user);
    }

    @DeleteMapping("/comments/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteComment(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        commentService.delete(id, user);
    }
}
