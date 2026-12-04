package com.devflow.web;

import com.devflow.dto.AnalysisDtos.*;
import com.devflow.security.AuthenticatedUser;
import com.devflow.service.AnalysisService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@Tag(name = "AI analysis")
@RestController
@RequestMapping("/api/issues/{id}")
@RequiredArgsConstructor
public class AnalysisController {

    private final AnalysisService analysisService;

    @PostMapping("/analyze")
    public AnalysisDto analyze(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                               @RequestParam(defaultValue = "false") boolean force) {
        return analysisService.analyze(id, force, user);
    }

    @GetMapping("/analysis")
    public AnalysisDto latest(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id) {
        return analysisService.latest(id, user);
    }

    @PostMapping("/approve-analysis")
    public ApproveAnalysisResponse approve(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                                           @Valid @RequestBody ApproveAnalysisRequest req) {
        return analysisService.approve(id, req, user);
    }

    @PostMapping("/reject-analysis")
    public AnalysisDto reject(@AuthenticationPrincipal AuthenticatedUser user, @PathVariable Long id,
                              @Valid @RequestBody RejectAnalysisRequest req) {
        return analysisService.reject(id, req, user);
    }
}
