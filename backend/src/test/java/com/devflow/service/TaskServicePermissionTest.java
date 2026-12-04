package com.devflow.service;

import com.devflow.domain.*;
import com.devflow.dto.TaskDtos.UpdateTaskRequest;
import com.devflow.exception.ApiException;
import com.devflow.repository.*;
import com.devflow.security.AuthenticatedUser;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.http.HttpStatus;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;
import java.util.Set;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class TaskServicePermissionTest {

    @Mock TaskRepository tasks;
    @Mock LabelRepository labels;
    @Mock ProjectMemberRepository members;
    @Mock ActivityLogRepository activityLogs;
    @Mock ProjectAccessService access;
    @Mock ActivityService activity;
    @Mock UserService userService;
    @Mock TaskMapper mapper;
    @InjectMocks TaskService service;

    Project project;
    Task task;
    User member;
    User other;
    AuthenticatedUser memberPrincipal = new AuthenticatedUser(2L, "member", GlobalRole.USER);

    @BeforeEach
    void setUp() {
        project = new Project();
        ReflectionTestUtils.setField(project, "id", 1L);
        member = user(2L, "member");
        other = user(3L, "other");
        task = new Task();
        ReflectionTestUtils.setField(task, "id", 10L);
        task.setProject(project);
        task.setTitle("Fix login");
        task.setPriority(Priority.MEDIUM);
        task.setStatus(TaskStatus.TODO);
        task.setVersion(4);
        when(tasks.findById(10L)).thenReturn(Optional.of(task));
        when(access.memberForWrite(1L, memberPrincipal)).thenReturn(new ProjectAccess(project, ProjectRole.MEMBER, false));
        when(userService.load(2L)).thenReturn(member);
    }

    private static User user(Long id, String name) {
        User u = new User();
        ReflectionTestUtils.setField(u, "id", id);
        u.setUsername(name);
        return u;
    }

    private UpdateTaskRequest req(Priority priority, Long assigneeId, long version) {
        return new UpdateTaskRequest("Fix login", null, TaskStatus.TODO, priority, null, null, null,
                assigneeId, null, Set.of(), version);
    }

    @Test
    void staleVersionIsRejectedWith409() {
        assertThatThrownBy(() -> service.update(10L, req(Priority.MEDIUM, null, 3), memberPrincipal))
                .isInstanceOf(ApiException.class)
                .extracting("status").isEqualTo(HttpStatus.CONFLICT);
    }

    @Test
    void memberCannotChangePriority() {
        assertThatThrownBy(() -> service.update(10L, req(Priority.CRITICAL, null, 4), memberPrincipal))
                .isInstanceOf(ApiException.class)
                .extracting("status").isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void memberCannotAssignSomeoneElse() {
        assertThatThrownBy(() -> service.update(10L, req(Priority.MEDIUM, 3L, 4), memberPrincipal))
                .isInstanceOf(ApiException.class)
                .extracting("status").isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void memberCannotTakeTaskFromSomeoneElse() {
        task.setAssignee(other);
        assertThatThrownBy(() -> service.update(10L, req(Priority.MEDIUM, 2L, 4), memberPrincipal))
                .isInstanceOf(ApiException.class)
                .extracting("status").isEqualTo(HttpStatus.FORBIDDEN);
    }

    @Test
    void assigneeMustBeProjectMember() {
        when(access.memberForWrite(1L, memberPrincipal)).thenReturn(new ProjectAccess(project, ProjectRole.MANAGER, false));
        when(members.findByProjectIdAndUserId(any(), any())).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.update(10L, req(Priority.MEDIUM, 99L, 4), memberPrincipal))
                .isInstanceOf(ApiException.class)
                .extracting("status").isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void memberCannotDeleteSomeoneElsesTask() {
        task.setReporter(other);
        assertThatThrownBy(() -> service.delete(10L, memberPrincipal))
                .isInstanceOf(ApiException.class)
                .extracting("status").isEqualTo(HttpStatus.FORBIDDEN);
    }
}
