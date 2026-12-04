package com.devflow.service;

import com.devflow.domain.AccountStatus;
import com.devflow.domain.User;
import com.devflow.dto.ActivityDto;
import com.devflow.dto.PageResponse;
import com.devflow.dto.UserDtos.AdminStats;
import com.devflow.dto.UserDtos.UserDto;
import com.devflow.domain.GlobalRole;
import com.devflow.exception.ApiException;
import com.devflow.repository.*;
import com.devflow.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

/** Admin-only operations. The /api/admin/** route is also restricted to ROLE_ADMIN in SecurityConfig. */
@Slf4j
@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserRepository users;
    private final ProjectRepository projects;
    private final TaskRepository tasks;
    private final AiAnalysisRepository analyses;
    private final ActivityLogRepository activity;
    private final AuthService authService;

    @Transactional(readOnly = true)
    public PageResponse<UserDto> listUsers(String q, int page, int size) {
        return PageResponse.of(users.search(TextUtils.escapeLike(q), PageRequest.of(page, size)), UserDto::from);
    }

    @Transactional
    public UserDto changeRole(AuthenticatedUser admin, Long userId, GlobalRole role) {
        if (admin.id().equals(userId)) {
            throw ApiException.badRequest("You cannot change your own role");
        }
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        GlobalRole old = user.getGlobalRole();
        user.setGlobalRole(role);
        log.info("security_event=role_changed targetUserId={} from={} to={} byAdminId={}", userId, old, role, admin.id());
        return UserDto.from(user);
    }

    @Transactional
    public UserDto changeStatus(AuthenticatedUser admin, Long userId, AccountStatus status) {
        if (admin.id().equals(userId)) {
            throw ApiException.badRequest("You cannot change your own account status");
        }
        User user = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        user.setStatus(status);
        if (status == AccountStatus.SUSPENDED) {
            authService.revokeAllSessions(user);   // kicks the user out immediately
        }
        log.info("security_event=status_changed targetUserId={} to={} byAdminId={}", userId, status, admin.id());
        return UserDto.from(user);
    }

    @Transactional(readOnly = true)
    public AdminStats stats() {
        return new AdminStats(users.count(), users.countByStatus(AccountStatus.ACTIVE),
                users.countByStatus(AccountStatus.SUSPENDED), projects.count(), tasks.count(),
                analyses.countByCreatedAtAfter(Instant.now().minus(Duration.ofDays(7))));
    }

    @Transactional(readOnly = true)
    public PageResponse<ActivityDto> activity(int page, int size) {
        return PageResponse.of(activity.findAllByOrderByCreatedAtDescIdDesc(PageRequest.of(page, size)), ActivityDto::from);
    }
}
