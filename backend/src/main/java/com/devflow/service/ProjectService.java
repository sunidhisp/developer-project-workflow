package com.devflow.service;

import com.devflow.domain.*;
import com.devflow.dto.ActivityDto;
import com.devflow.dto.PageResponse;
import com.devflow.dto.ProjectDtos.*;
import com.devflow.exception.ApiException;
import com.devflow.repository.*;
import com.devflow.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class ProjectService {

    private static final String DEFAULT_LABEL_COLOR = "#64748b";

    private final ProjectRepository projects;
    private final ProjectMemberRepository members;
    private final LabelRepository labels;
    private final TaskRepository tasks;
    private final ActivityLogRepository activityLogs;
    private final ProjectAccessService access;
    private final ActivityService activity;
    private final UserService userService;
    private final com.devflow.repository.UserRepository userRepository;

    // ------------------------------------------------------------------ queries

    @Transactional(readOnly = true)
    public List<ProjectSummary> list(AuthenticatedUser user, boolean includeArchived) {
        List<Project> visible = user.isAdmin()
                ? projects.findAllVisible(includeArchived)
                : projects.findForMember(user.id(), includeArchived);
        if (visible.isEmpty()) {
            return List.of();
        }
        List<Long> ids = visible.stream().map(Project::getId).toList();
        Map<Long, ProjectRole> myRoles = members.findByUserAndProjects(user.id(), ids).stream()
                .collect(Collectors.toMap(m -> m.getProject().getId(), ProjectMember::getProjectRole));
        Map<Long, Long> memberCounts = toCountMap(members.countByProjectIds(ids));
        Map<Long, long[]> taskCounts = taskCounts(ids);
        return visible.stream().map(p -> {
            long[] tc = taskCounts.getOrDefault(p.getId(), new long[2]);
            return new ProjectSummary(p.getId(), p.getName(), p.getDescription(), p.getStatus(), p.getStartDate(),
                    p.getEndDate(), p.isArchived(), myRoles.get(p.getId()), memberCounts.getOrDefault(p.getId(), 0L),
                    tc[0], tc[1], percent(tc[1], tc[0]));
        }).toList();
    }

    @Transactional(readOnly = true)
    public ProjectDetail get(Long projectId, AuthenticatedUser user) {
        return toDetail(access.read(projectId, user));
    }

    @Transactional(readOnly = true)
    public PageResponse<ActivityDto> activity(Long projectId, AuthenticatedUser user, int page, int size) {
        access.read(projectId, user);
        return PageResponse.of(activityLogs.findByProjectIdOrderByCreatedAtDescIdDesc(projectId, PageRequest.of(page, size)),
                ActivityDto::from);
    }

    // ------------------------------------------------------------------ project lifecycle

    @Transactional
    public ProjectDetail create(ProjectRequest req, AuthenticatedUser current) {
        validateDates(req);
        User creator = userService.load(current.id());
        Project p = new Project();
        apply(p, req);
        p.setCreatedBy(creator);
        projects.save(p);
        members.save(new ProjectMember(p, creator, ProjectRole.MANAGER));   // creator manages the project
        activity.log(p, null, creator, ActivityAction.PROJECT_CREATED, "name", null, p.getName());
        return toDetail(new ProjectAccess(p, ProjectRole.MANAGER, current.isAdmin()));
    }

    @Transactional
    public ProjectDetail update(Long projectId, ProjectRequest req, AuthenticatedUser current) {
        ProjectAccess a = access.manager(projectId, current);
        validateDates(req);
        Project p = a.project();
        ProjectStatus oldStatus = p.getStatus();
        apply(p, req);
        User actor = userService.load(current.id());
        activity.log(p, null, actor, ActivityAction.PROJECT_UPDATED, "status", oldStatus, p.getStatus());
        return toDetail(a);
    }

    @Transactional
    public ProjectDetail setArchived(Long projectId, boolean archived, AuthenticatedUser current) {
        ProjectAccess a = access.manager(projectId, current);
        a.project().setArchived(archived);
        activity.log(a.project(), null, userService.load(current.id()),
                archived ? ActivityAction.PROJECT_ARCHIVED : ActivityAction.PROJECT_UNARCHIVED);
        return toDetail(a);
    }

    /** Hard delete, admin only (enforced by @PreAuthorize on the controller and checked again here). */
    @Transactional
    public void delete(Long projectId, AuthenticatedUser current) {
        if (!current.isAdmin()) {
            throw ApiException.forbidden("Only administrators can permanently delete projects");
        }
        Project p = projects.findById(projectId).orElseThrow(() -> ApiException.notFound("Project"));
        projects.delete(p);   // FKs cascade to members, labels, tasks, comments, analyses, activity
    }

    // ------------------------------------------------------------------ members

    @Transactional
    public MemberDto addMember(Long projectId, AddMemberRequest req, AuthenticatedUser current) {
        ProjectAccess a = access.managerForWrite(projectId, current);
        User user = userRepository.findByUsernameIgnoreCase(req.username().trim())
                .filter(User::isActive)
                .orElseThrow(() -> ApiException.notFound("User"));
        if (members.existsByProjectIdAndUserId(projectId, user.getId())) {
            throw ApiException.conflict("User is already a member of this project");
        }
        ProjectMember m = members.save(new ProjectMember(a.project(), user, req.projectRole()));
        activity.log(a.project(), null, userService.load(current.id()), ActivityAction.MEMBER_ADDED,
                "member", null, user.getUsername() + " (" + req.projectRole() + ")");
        return MemberDto.from(m);
    }

    @Transactional
    public MemberDto changeMemberRole(Long projectId, Long userId, ProjectRole role, AuthenticatedUser current) {
        ProjectAccess a = access.managerForWrite(projectId, current);
        ProjectMember m = members.findByProjectIdAndUserId(projectId, userId)
                .orElseThrow(() -> ApiException.notFound("Member"));
        ProjectRole old = m.getProjectRole();
        if (old == ProjectRole.MANAGER && role != ProjectRole.MANAGER
                && members.countByProjectIdAndProjectRole(projectId, ProjectRole.MANAGER) <= 1) {
            throw ApiException.badRequest("A project must keep at least one manager");
        }
        m.setProjectRole(role);
        activity.log(a.project(), null, userService.load(current.id()), ActivityAction.MEMBER_ROLE_CHANGED,
                m.getUser().getUsername(), old, role);
        return MemberDto.from(m);
    }

    @Transactional
    public void removeMember(Long projectId, Long userId, AuthenticatedUser current) {
        ProjectAccess a = access.managerForWrite(projectId, current);
        ProjectMember m = members.findByProjectIdAndUserId(projectId, userId)
                .orElseThrow(() -> ApiException.notFound("Member"));
        if (m.getProjectRole() == ProjectRole.MANAGER
                && members.countByProjectIdAndProjectRole(projectId, ProjectRole.MANAGER) <= 1) {
            throw ApiException.badRequest("A project must keep at least one manager");
        }
        tasks.unassignAll(projectId, userId);
        members.delete(m);
        activity.log(a.project(), null, userService.load(current.id()), ActivityAction.MEMBER_REMOVED,
                "member", m.getUser().getUsername(), null);
    }

    // ------------------------------------------------------------------ labels

    @Transactional
    public LabelDto createLabel(Long projectId, LabelRequest req, AuthenticatedUser current) {
        ProjectAccess a = access.memberForWrite(projectId, current);
        if (labels.existsByProjectIdAndNameIgnoreCase(projectId, req.name())) {
            throw ApiException.conflict("Label already exists");
        }
        Label label = labels.save(new Label(a.project(), req.name(),
                req.color() == null ? DEFAULT_LABEL_COLOR : req.color()));
        return LabelDto.from(label);
    }

    @Transactional
    public void deleteLabel(Long projectId, Long labelId, AuthenticatedUser current) {
        access.managerForWrite(projectId, current);
        Label label = labels.findByIdAndProjectId(labelId, projectId).orElseThrow(() -> ApiException.notFound("Label"));
        labels.delete(label);
    }

    // ------------------------------------------------------------------ helpers

    private void apply(Project p, ProjectRequest req) {
        p.setName(req.name().trim());
        p.setDescription(TextUtils.trimToNull(req.description()));
        p.setStatus(req.status() == null ? ProjectStatus.PLANNING : req.status());
        p.setStartDate(req.startDate());
        p.setEndDate(req.endDate());
    }

    private void validateDates(ProjectRequest req) {
        if (req.startDate() != null && req.endDate() != null && req.endDate().isBefore(req.startDate())) {
            throw ApiException.badRequest("End date cannot be before start date");
        }
    }

    private ProjectDetail toDetail(ProjectAccess a) {
        Project p = a.project();
        List<MemberDto> memberDtos = members.findByProjectIdWithUser(p.getId()).stream().map(MemberDto::from).toList();
        List<LabelDto> labelDtos = labels.findByProjectIdOrderByNameAsc(p.getId()).stream().map(LabelDto::from).toList();
        long[] tc = taskCounts(List.of(p.getId())).getOrDefault(p.getId(), new long[2]);
        return new ProjectDetail(p.getId(), p.getName(), p.getDescription(), p.getStatus(), p.getStartDate(),
                p.getEndDate(), p.isArchived(), a.role(), memberDtos.size(), tc[0], tc[1], percent(tc[1], tc[0]),
                memberDtos, labelDtos, p.getCreatedAt(), p.getUpdatedAt());
    }

    /** projectId -> [total, done] */
    private Map<Long, long[]> taskCounts(Collection<Long> ids) {
        Map<Long, long[]> result = new HashMap<>();
        for (Object[] row : tasks.countByProjectAndStatus(ids)) {
            long[] c = result.computeIfAbsent((Long) row[0], k -> new long[2]);
            long n = (Long) row[2];
            c[0] += n;
            if (row[1] == TaskStatus.DONE) {
                c[1] += n;
            }
        }
        return result;
    }

    private static Map<Long, Long> toCountMap(List<Object[]> rows) {
        return rows.stream().collect(Collectors.toMap(r -> (Long) r[0], r -> (Long) r[1]));
    }

    static int percent(long part, long total) {
        return total == 0 ? 0 : (int) Math.round(part * 100.0 / total);
    }

}
