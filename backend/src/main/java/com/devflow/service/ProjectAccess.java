package com.devflow.service;

import com.devflow.domain.Project;
import com.devflow.domain.ProjectRole;

/** The caller's relationship to one project. {@code role} is null for an admin who is not a member. */
public record ProjectAccess(Project project, ProjectRole role, boolean admin) {

    public boolean isManager() {
        return role == ProjectRole.MANAGER;
    }

    public boolean isMember() {
        return role != null;
    }
}
