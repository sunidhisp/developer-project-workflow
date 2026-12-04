package com.devflow.service;

import com.devflow.domain.User;
import com.devflow.dto.UserDtos.*;
import com.devflow.exception.ApiException;
import com.devflow.repository.UserRepository;
import com.devflow.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final AuthService authService;

    public User load(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User"));
    }

    @Transactional(readOnly = true)
    public UserDto me(AuthenticatedUser current) {
        return UserDto.from(load(current.id()));
    }

    /** Only name and email can be changed here; role/status are admin-only endpoints. */
    @Transactional
    public UserDto updateProfile(AuthenticatedUser current, UpdateProfileRequest req) {
        User user = load(current.id());
        String email = req.email().trim().toLowerCase();
        if (!email.equalsIgnoreCase(user.getEmail()) && users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("Email is already registered");
        }
        user.setEmail(email);
        user.setFullName(req.fullName().trim());
        return UserDto.from(user);
    }

    @Transactional
    public void changePassword(AuthenticatedUser current, ChangePasswordRequest req) {
        User user = load(current.id());
        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            throw ApiException.badRequest("Current password is incorrect");
        }
        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        authService.revokeAllSessions(user);   // logs out every device, including stolen tokens
        log.info("security_event=password_changed userId={}", user.getId());
    }

    @Transactional(readOnly = true)
    public List<UserSummary> search(String q) {
        String term = TextUtils.escapeLike(q);
        if (term.length() < 2) {
            return List.of();
        }
        return users.searchActive(term, PageRequest.of(0, 10)).stream().map(UserSummary::from).toList();
    }
}
