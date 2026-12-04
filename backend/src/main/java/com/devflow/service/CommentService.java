package com.devflow.service;

import com.devflow.domain.ActivityAction;
import com.devflow.domain.Comment;
import com.devflow.domain.Task;
import com.devflow.domain.User;
import com.devflow.dto.CommentDtos.CommentDto;
import com.devflow.dto.UserDtos.UserSummary;
import com.devflow.exception.ApiException;
import com.devflow.repository.CommentRepository;
import com.devflow.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Comment bodies are stored as plain text and returned as-is. They are never rendered as HTML
 * on the server; the React client renders them as text, so a "&lt;script&gt;" comment shows up literally.
 */
@Service
@RequiredArgsConstructor
public class CommentService {

    private final CommentRepository comments;
    private final TaskService taskService;
    private final ProjectAccessService access;
    private final ActivityService activity;
    private final UserService userService;

    @Transactional(readOnly = true)
    public List<CommentDto> list(Long taskId, AuthenticatedUser user) {
        Task task = taskService.loadReadable(taskId, user);
        ProjectAccess a = access.read(task.getProject().getId(), user);
        return comments.findByTaskId(taskId).stream().map(c -> toDto(c, user, a)).toList();
    }

    @Transactional
    public CommentDto add(Long taskId, String body, AuthenticatedUser user) {
        Task task = taskService.loadReadable(taskId, user);
        ProjectAccess a = access.memberForWrite(task.getProject().getId(), user);
        User author = userService.load(user.id());
        Comment c = new Comment();
        c.setTask(task);
        c.setAuthor(author);
        c.setBody(body.trim());
        comments.save(c);
        activity.log(a.project(), task, author, ActivityAction.COMMENT_ADDED);
        return toDto(c, user, a);
    }

    @Transactional
    public CommentDto edit(Long commentId, String body, AuthenticatedUser user) {
        Comment c = load(commentId, user);
        ProjectAccess a = access.memberForWrite(c.getTask().getProject().getId(), user);
        if (!isAuthor(c, user)) {
            throw ApiException.forbidden("You can only edit your own comments");
        }
        c.setBody(body.trim());
        c.setEdited(true);
        return toDto(c, user, a);
    }

    @Transactional
    public void delete(Long commentId, AuthenticatedUser user) {
        Comment c = load(commentId, user);
        ProjectAccess a = access.memberForWrite(c.getTask().getProject().getId(), user);
        if (!isAuthor(c, user) && !a.isManager()) {
            throw ApiException.forbidden("You can only delete your own comments");
        }
        comments.delete(c);
    }

    private Comment load(Long id, AuthenticatedUser user) {
        Comment c = comments.findById(id).orElseThrow(() -> ApiException.notFound("Comment"));
        access.read(c.getTask().getProject().getId(), user);   // 404 for outsiders
        return c;
    }

    private static boolean isAuthor(Comment c, AuthenticatedUser user) {
        return c.getAuthor() != null && c.getAuthor().getId().equals(user.id());
    }

    private static CommentDto toDto(Comment c, AuthenticatedUser user, ProjectAccess a) {
        boolean mine = isAuthor(c, user);
        return new CommentDto(c.getId(), c.getTask().getId(), UserSummary.from(c.getAuthor()), c.getBody(),
                c.isEdited(), mine && a.isMember(), (mine || a.isManager()) && a.isMember(),
                c.getCreatedAt(), c.getUpdatedAt());
    }
}
