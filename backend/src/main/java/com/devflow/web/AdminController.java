package com.devflow.web;

import com.devflow.dto.ActivityDto;
import com.devflow.dto.PageResponse;
import com.devflow.dto.UserDtos.*;
import com.devflow.security.AuthenticatedUser;
import com.devflow.service.AdminService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

/** Defense in depth: /api/admin/** is ADMIN-only in SecurityConfig AND here via @PreAuthorize. */
@Tag(name = "Admin")
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;

    @GetMapping("/users")
    public PageResponse<UserDto> users(@RequestParam(defaultValue = "") String q,
                                       @RequestParam(defaultValue = "0") int page,
                                       @RequestParam(defaultValue = "20") int size) {
        return adminService.listUsers(q, Paging.page(page), Paging.size(size));
    }

    @PutMapping("/users/{id}/role")
    public UserDto changeRole(@AuthenticationPrincipal AuthenticatedUser admin, @PathVariable Long id,
                              @Valid @RequestBody ChangeRoleRequest req) {
        return adminService.changeRole(admin, id, req.globalRole());
    }

    @PutMapping("/users/{id}/status")
    public UserDto changeStatus(@AuthenticationPrincipal AuthenticatedUser admin, @PathVariable Long id,
                                @Valid @RequestBody ChangeStatusRequest req) {
        return adminService.changeStatus(admin, id, req.status());
    }

    @GetMapping("/stats")
    public AdminStats stats() {
        return adminService.stats();
    }

    @GetMapping("/activity")
    public PageResponse<ActivityDto> activity(@RequestParam(defaultValue = "0") int page,
                                              @RequestParam(defaultValue = "20") int size) {
        return adminService.activity(Paging.page(page), Paging.size(size));
    }
}
