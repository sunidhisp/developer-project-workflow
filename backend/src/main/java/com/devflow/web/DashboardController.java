package com.devflow.web;

import com.devflow.dto.DashboardSummary;
import com.devflow.security.AuthenticatedUser;
import com.devflow.service.DashboardService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Dashboard")
@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/summary")
    public DashboardSummary summary(@AuthenticationPrincipal AuthenticatedUser user,
                                    @RequestParam(required = false) Long projectId) {
        return dashboardService.summary(projectId, user);
    }
}
