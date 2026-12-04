package com.devflow.service;

import com.devflow.domain.*;
import com.devflow.dto.AnalysisDtos.ApproveAnalysisRequest;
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

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class AnalysisServiceApprovalTest {

    @Mock TaskRepository tasks;
    @Mock AiAnalysisRepository analyses;
    @Mock LabelRepository labels;
    @Mock TaskService taskService;
    @Mock TaskMapper taskMapper;
    @Mock ProjectAccessService access;
    @Mock ActivityService activity;
    @Mock UserService userService;
    @InjectMocks AnalysisService service;

    AuthenticatedUser manager = new AuthenticatedUser(1L, "pm", GlobalRole.USER);
    Project project = new Project();
    Task task = new Task();
    AiAnalysis analysis = new AiAnalysis();

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(project, "id", 1L);
        ReflectionTestUtils.setField(task, "id", 10L);
        task.setProject(project);
        task.setType(TaskType.BUG);
        task.setPriority(Priority.LOW);
        analysis.setId(5L);
        analysis.setTask(task);
        analysis.setSuggestedSeverity(Severity.HIGH);
        analysis.setSuggestedPriority(Priority.HIGH);
        analysis.setSuggestedLabels(List.of("auth", "backend"));
        when(taskService.loadReadable(10L, manager)).thenReturn(task);
        when(access.managerForWrite(1L, manager)).thenReturn(new ProjectAccess(project, ProjectRole.MANAGER, false));
        when(analyses.findById(5L)).thenReturn(Optional.of(analysis));
        when(analyses.findFirstByTaskIdOrderByIdDesc(10L)).thenReturn(Optional.of(analysis));
        when(userService.load(1L)).thenReturn(new User());
        when(labels.findByProjectIdOrderByNameAsc(any())).thenReturn(List.of());
    }

    @Test
    void cannotAcceptLabelsTheAiDidNotSuggest() {
        var req = new ApproveAnalysisRequest(5L, false, false, List.of("admin"));
        assertThatThrownBy(() -> service.approve(10L, req, manager))
                .isInstanceOf(ApiException.class).extracting("status").isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void acceptingNothingIsRejected() {
        var req = new ApproveAnalysisRequest(5L, false, false, List.of());
        assertThatThrownBy(() -> service.approve(10L, req, manager))
                .isInstanceOf(ApiException.class).extracting("status").isEqualTo(HttpStatus.BAD_REQUEST);
    }

    @Test
    void analysisFromAnotherTaskIsNotFound() {
        Task otherTask = new Task();
        ReflectionTestUtils.setField(otherTask, "id", 99L);
        analysis.setTask(otherTask);
        var req = new ApproveAnalysisRequest(5L, true, false, List.of());
        assertThatThrownBy(() -> service.approve(10L, req, manager))
                .isInstanceOf(ApiException.class).extracting("status").isEqualTo(HttpStatus.NOT_FOUND);
    }

    @Test
    void partialApprovalAppliesOnlyAcceptedFields() {
        var req = new ApproveAnalysisRequest(5L, true, false, List.of());
        service.approve(10L, req, manager);
        assertThat(task.getSeverity()).isEqualTo(Severity.HIGH);
        assertThat(task.getPriority()).isEqualTo(Priority.LOW);      // untouched
        assertThat(analysis.getStatus()).isEqualTo(AnalysisStatus.PARTIALLY_APPROVED);
        assertThat(analysis.getAcceptedFields()).containsExactly("severity");
    }

    @Test
    void reviewedAnalysisCannotBeApprovedTwice() {
        analysis.setStatus(AnalysisStatus.REJECTED);
        var req = new ApproveAnalysisRequest(5L, true, false, List.of());
        assertThatThrownBy(() -> service.approve(10L, req, manager))
                .isInstanceOf(ApiException.class).extracting("status").isEqualTo(HttpStatus.CONFLICT);
    }
}
