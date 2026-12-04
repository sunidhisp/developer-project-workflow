package com.devflow.web;

import com.devflow.dto.UserDtos.*;
import com.devflow.security.AuthenticatedUser;
import com.devflow.service.UserService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Tag(name = "Users")
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping("/me")
    public UserDto me(@AuthenticationPrincipal AuthenticatedUser user) {
        return userService.me(user);
    }

    @PutMapping("/me")
    public UserDto updateMe(@AuthenticationPrincipal AuthenticatedUser user, @Valid @RequestBody UpdateProfileRequest req) {
        return userService.updateProfile(user, req);
    }

    @PutMapping("/me/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@AuthenticationPrincipal AuthenticatedUser user, @Valid @RequestBody ChangePasswordRequest req) {
        userService.changePassword(user, req);
    }

    @GetMapping("/search")
    public List<UserSummary> search(@RequestParam(defaultValue = "") String q) {
        return userService.search(q.length() > 50 ? q.substring(0, 50) : q);
    }
}
