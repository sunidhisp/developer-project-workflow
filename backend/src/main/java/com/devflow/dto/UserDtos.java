package com.devflow.dto;

import com.devflow.domain.AccountStatus;
import com.devflow.domain.GlobalRole;
import com.devflow.domain.User;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class UserDtos {

    private UserDtos() {
    }

    /** Full profile — only returned to the user themselves and to admins. */
    public record UserDto(Long id, String username, String email, String fullName,
                          GlobalRole globalRole, AccountStatus status, Instant createdAt) {
        public static UserDto from(User u) {
            return new UserDto(u.getId(), u.getUsername(), u.getEmail(), u.getFullName(),
                    u.getGlobalRole(), u.getStatus(), u.getCreatedAt());
        }
    }

    /** Public view of another user: no email, no role, no status. */
    public record UserSummary(Long id, String username, String fullName) {
        public static UserSummary from(User u) {
            return u == null ? null : new UserSummary(u.getId(), u.getUsername(), u.getFullName());
        }
    }

    public record UpdateProfileRequest(@NotBlank @Size(max = 100) String fullName,
                                       @NotBlank @Email @Size(max = 254) String email) {
    }

    public record ChangePasswordRequest(
            @NotBlank @Size(max = 72) String currentPassword,
            @NotBlank @Pattern(regexp = AuthDtos.PASSWORD_RULE, message = AuthDtos.PASSWORD_MESSAGE) String newPassword) {
    }

    public record ChangeRoleRequest(@NotNull GlobalRole globalRole) {
    }

    public record ChangeStatusRequest(@NotNull AccountStatus status) {
    }

    public record AdminStats(long totalUsers, long activeUsers, long suspendedUsers,
                             long totalProjects, long totalTasks, long aiAnalysesLast7Days) {
    }
}
