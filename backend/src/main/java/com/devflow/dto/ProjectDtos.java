package com.devflow.dto;

import com.devflow.domain.Label;
import com.devflow.domain.ProjectMember;
import com.devflow.domain.ProjectRole;
import com.devflow.domain.ProjectStatus;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public final class ProjectDtos {

    private ProjectDtos() {
    }

    public record ProjectRequest(@NotBlank @Size(max = 120) String name,
                                 @Size(max = 2000) String description,
                                 ProjectStatus status,
                                 LocalDate startDate,
                                 LocalDate endDate) {
    }

    public record ProjectSummary(Long id, String name, String description, ProjectStatus status,
                                 LocalDate startDate, LocalDate endDate, boolean archived, ProjectRole myRole,
                                 long memberCount, long taskCount, long completedTaskCount, int completionPercent) {
    }

    public record ProjectDetail(Long id, String name, String description, ProjectStatus status,
                                LocalDate startDate, LocalDate endDate, boolean archived, ProjectRole myRole,
                                long memberCount, long taskCount, long completedTaskCount, int completionPercent,
                                List<MemberDto> members, List<LabelDto> labels, Instant createdAt, Instant updatedAt) {
    }

    public record MemberDto(Long userId, String username, String fullName, ProjectRole projectRole, Instant joinedAt) {
        public static MemberDto from(ProjectMember m) {
            return new MemberDto(m.getUser().getId(), m.getUser().getUsername(), m.getUser().getFullName(),
                    m.getProjectRole(), m.getJoinedAt());
        }
    }

    public record AddMemberRequest(@NotBlank @Size(max = 30) String username, @NotNull ProjectRole projectRole) {
    }

    public record ChangeMemberRoleRequest(@NotNull ProjectRole projectRole) {
    }

    public record LabelDto(Long id, String name, String color) {
        public static LabelDto from(Label l) {
            return new LabelDto(l.getId(), l.getName(), l.getColor());
        }
    }

    public record LabelRequest(@NotBlank @Pattern(regexp = "^[a-z0-9][a-z0-9-]{0,29}$",
                                       message = "must be lowercase letters, digits or dashes (max 30)") String name,
                               @Pattern(regexp = "^#[0-9a-fA-F]{6}$", message = "must be a hex color like #3b82f6")
                               String color) {
    }
}
