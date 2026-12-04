package com.devflow.service;

import com.devflow.domain.Project;
import com.devflow.domain.ProjectMember;
import com.devflow.exception.ApiException;
import com.devflow.repository.ProjectMemberRepository;
import com.devflow.repository.ProjectRepository;
import com.devflow.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

/**
 * Single place where project-level authorization is decided. Every service that touches
 * project data goes through one of these methods, so changing an id in a URL never bypasses it.
 *
 * <ul>
 *   <li>{@link #read}: members and admins. Everyone else gets 404 (we don't reveal the project exists).</li>
 *   <li>{@link #member}: must be a member (admins who aren't members can look but not write).</li>
 *   <li>{@link #manager}: must be a MANAGER of this project.</li>
 * </ul>
 */
@Service
@RequiredArgsConstructor
public class ProjectAccessService {

    private final ProjectRepository projects;
    private final ProjectMemberRepository members;

    public ProjectAccess read(Long projectId, AuthenticatedUser user) {
        Project project = projects.findById(projectId).orElseThrow(() -> ApiException.notFound("Project"));
        ProjectMember membership = members.findByProjectIdAndUserId(projectId, user.id()).orElse(null);
        if (membership == null && !user.isAdmin()) {
            throw ApiException.notFound("Project");
        }
        return new ProjectAccess(project, membership == null ? null : membership.getProjectRole(), user.isAdmin());
    }

    public ProjectAccess member(Long projectId, AuthenticatedUser user) {
        ProjectAccess access = read(projectId, user);
        if (!access.isMember()) {
            throw ApiException.forbidden("Only project members can do this");
        }
        return access;
    }

    public ProjectAccess manager(Long projectId, AuthenticatedUser user) {
        ProjectAccess access = read(projectId, user);
        if (!access.isManager()) {
            throw ApiException.forbidden("Only project managers can do this");
        }
        return access;
    }

    /** Like {@link #member} but also refuses writes to archived projects. */
    public ProjectAccess memberForWrite(Long projectId, AuthenticatedUser user) {
        ProjectAccess access = member(projectId, user);
        requireNotArchived(access.project());
        return access;
    }

    public ProjectAccess managerForWrite(Long projectId, AuthenticatedUser user) {
        ProjectAccess access = manager(projectId, user);
        requireNotArchived(access.project());
        return access;
    }

    public void requireNotArchived(Project project) {
        if (project.isArchived()) {
            throw ApiException.badRequest("Project is archived and read-only");
        }
    }
}
