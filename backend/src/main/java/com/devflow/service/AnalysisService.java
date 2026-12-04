package com.devflow.service;

import com.devflow.config.AppProperties;
import com.devflow.domain.*;
import com.devflow.dto.AnalysisDtos.*;
import com.devflow.dto.UserDtos.UserSummary;
import com.devflow.exception.ApiException;
import com.devflow.repository.AiAnalysisRepository;
import com.devflow.repository.LabelRepository;
import com.devflow.repository.TaskRepository;
import com.devflow.security.AuthenticatedUser;
import com.devflow.security.RateLimiter;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * AI-assisted triage. The AI only produces suggestions stored in ai_analysis; the task changes
 * only when a project manager approves specific fields.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AnalysisService {

    private static final String NEW_LABEL_COLOR = "#8b5cf6";

    private final TaskRepository tasks;
    private final AiAnalysisRepository analyses;
    private final LabelRepository labels;
    private final TaskService taskService;
    private final TaskMapper taskMapper;
    private final ProjectAccessService access;
    private final ActivityService activity;
    private final UserService userService;
    private final AiClient aiClient;
    private final RateLimiter rateLimiter;
    private final AppProperties props;
    private final TransactionTemplate tx;

    private record Prepared(Long taskId, String inputHash, AiAnalyzeRequest request, AiAnalysis cached) {
    }

    /**
     * Not @Transactional on purpose: the slow AI call runs between two short transactions,
     * so we don't hold a database connection for up to 25 seconds.
     */
    public AnalysisDto analyze(Long taskId, boolean force, AuthenticatedUser user) {
        Prepared prep = tx.execute(status -> prepare(taskId, force, user));
        if (prep.cached() != null) {
            return tx.execute(status -> toDto(analyses.findById(prep.cached().getId()).orElseThrow(), true));
        }

        rateLimiter.check("analyze:" + user.id(), props.rateLimit().analyzePerUserPerMinute(), Duration.ofMinutes(1),
                "Too many AI analyses. Try again in a minute.");

        long started = System.currentTimeMillis();
        AiClient.Suggestion s = aiClient.analyze(prep.request());
        int latency = (int) (System.currentTimeMillis() - started);

        return tx.execute(status -> save(prep, s, latency, user));
    }

    private Prepared prepare(Long taskId, boolean force, AuthenticatedUser user) {
        Task task = taskService.loadReadable(taskId, user);
        access.memberForWrite(task.getProject().getId(), user);
        if (!task.isBug()) {
            throw ApiException.badRequest("AI analysis is available for bugs only");
        }
        if (task.getDescription() == null || task.getDescription().isBlank()) {
            throw ApiException.badRequest("Add a description before requesting AI analysis");
        }
        String hash = inputHash(task);
        if (!force) {
            Optional<AiAnalysis> latest = analyses.findFirstByTaskIdOrderByIdDesc(taskId);
            if (latest.isPresent() && latest.get().getInputHash().equals(hash)) {
                return new Prepared(taskId, hash, null, latest.get());   // cache hit: no LLM cost
            }
        }
        List<String> existing = labels.findByProjectIdOrderByNameAsc(task.getProject().getId()).stream()
                .map(Label::getName).toList();
        return new Prepared(taskId, hash, new AiAnalyzeRequest(task.getTitle(), task.getDescription(),
                task.getReproductionSteps(), task.getEnvironment(), existing), null);
    }

    private AnalysisDto save(Prepared prep, AiClient.Suggestion s, int latency, AuthenticatedUser user) {
        Task task = tasks.findById(prep.taskId()).orElseThrow(() -> ApiException.notFound("Task"));
        User requester = userService.load(user.id());
        AiAnalysis a = new AiAnalysis();
        a.setTask(task);
        a.setSummary(s.summary());
        a.setSuggestedSeverity(s.severity());
        a.setSuggestedPriority(s.priority());
        a.setSuggestedLabels(new ArrayList<>(s.labels()));
        a.setSuggestions(new ArrayList<>(s.suggestions()));
        a.setMissingInformation(new ArrayList<>(s.missingInformation()));
        a.setModel(s.model());
        a.setInputHash(prep.inputHash());
        a.setInjectionSuspected(s.injectionSuspected());
        a.setLatencyMs(latency);
        a.setRequestedBy(requester);
        analyses.save(a);
        activity.log(task.getProject(), task, requester, ActivityAction.AI_ANALYSIS_REQUESTED);
        if (s.injectionSuspected()) {
            log.warn("security_event=prompt_injection_suspected taskId={} userId={}", task.getId(), user.id());
        }
        return toDto(a, false);
    }

    @Transactional(readOnly = true)
    public AnalysisDto latest(Long taskId, AuthenticatedUser user) {
        taskService.loadReadable(taskId, user);
        AiAnalysis a = analyses.findFirstByTaskIdOrderByIdDesc(taskId)
                .orElseThrow(() -> ApiException.notFound("Analysis"));
        return toDto(a, false);
    }

    @Transactional
    public ApproveAnalysisResponse approve(Long taskId, ApproveAnalysisRequest req, AuthenticatedUser user) {
        Task task = taskService.loadReadable(taskId, user);
        ProjectAccess pa = access.managerForWrite(task.getProject().getId(), user);
        AiAnalysis a = reviewable(taskId, req.analysisId());
        User reviewer = userService.load(user.id());

        // Only labels the AI actually suggested can be accepted through this endpoint.
        Set<String> suggested = new HashSet<>(a.getSuggestedLabels());
        List<String> acceptedLabels = req.acceptedLabels() == null ? List.of()
                : req.acceptedLabels().stream().map(l -> l.trim().toLowerCase(Locale.ROOT)).distinct().toList();
        if (!suggested.containsAll(acceptedLabels)) {
            throw ApiException.badRequest("You can only accept labels that the AI suggested");
        }
        boolean acceptSeverity = req.acceptSeverity() && a.getSuggestedSeverity() != null;
        boolean acceptPriority = req.acceptPriority() && a.getSuggestedPriority() != null;
        if (!acceptSeverity && !acceptPriority && acceptedLabels.isEmpty()) {
            throw ApiException.badRequest("Nothing selected. Use reject to dismiss the analysis.");
        }

        List<String> accepted = new ArrayList<>();
        Project p = pa.project();
        if (acceptSeverity && a.getSuggestedSeverity() != task.getSeverity()) {
            activity.log(p, task, reviewer, ActivityAction.SEVERITY_CHANGED, "severity", task.getSeverity(), a.getSuggestedSeverity());
            task.setSeverity(a.getSuggestedSeverity());
        }
        if (acceptSeverity) {
            accepted.add("severity");
        }
        if (acceptPriority && a.getSuggestedPriority() != task.getPriority()) {
            activity.log(p, task, reviewer, ActivityAction.PRIORITY_CHANGED, "priority", task.getPriority(), a.getSuggestedPriority());
            task.setPriority(a.getSuggestedPriority());
        }
        if (acceptPriority) {
            accepted.add("priority");
        }
        if (!acceptedLabels.isEmpty()) {
            String before = task.getLabels().stream().map(Label::getName).sorted().collect(Collectors.joining(", "));
            for (String name : acceptedLabels) {
                Label label = labels.findByProjectIdAndNameIgnoreCase(p.getId(), name)
                        .orElseGet(() -> labels.save(new Label(p, name, NEW_LABEL_COLOR)));
                task.getLabels().add(label);
            }
            String after = task.getLabels().stream().map(Label::getName).sorted().collect(Collectors.joining(", "));
            activity.log(p, task, reviewer, ActivityAction.LABELS_CHANGED, "labels", before, after);
            accepted.add("labels");
        }

        boolean everything = acceptSeverity == (a.getSuggestedSeverity() != null)
                && acceptPriority == (a.getSuggestedPriority() != null)
                && acceptedLabels.size() == suggested.size();
        a.setStatus(everything ? AnalysisStatus.APPROVED : AnalysisStatus.PARTIALLY_APPROVED);
        a.setAcceptedFields(accepted);
        a.setReviewedBy(reviewer);
        a.setReviewedAt(Instant.now());
        activity.log(p, task, reviewer, ActivityAction.AI_ANALYSIS_APPROVED, "accepted", null, String.join(", ", accepted));
        tasks.flush();
        return new ApproveAnalysisResponse(toDto(a, false), taskMapper.toDto(task));
    }

    @Transactional
    public AnalysisDto reject(Long taskId, RejectAnalysisRequest req, AuthenticatedUser user) {
        Task task = taskService.loadReadable(taskId, user);
        ProjectAccess pa = access.managerForWrite(task.getProject().getId(), user);
        AiAnalysis a = reviewable(taskId, req.analysisId());
        User reviewer = userService.load(user.id());
        a.setStatus(AnalysisStatus.REJECTED);
        a.setReviewedBy(reviewer);
        a.setReviewedAt(Instant.now());
        a.setReviewNote(TextUtils.trimToNull(req.reason()));
        activity.log(pa.project(), task, reviewer, ActivityAction.AI_ANALYSIS_REJECTED);
        return toDto(a, false);
    }

    /** The analysis must belong to this task (no cross-task IDOR), be the latest, and not yet reviewed. */
    private AiAnalysis reviewable(Long taskId, Long analysisId) {
        AiAnalysis a = analyses.findById(analysisId)
                .filter(x -> x.getTask().getId().equals(taskId))
                .orElseThrow(() -> ApiException.notFound("Analysis"));
        AiAnalysis latest = analyses.findFirstByTaskIdOrderByIdDesc(taskId).orElseThrow();
        if (!latest.getId().equals(a.getId())) {
            throw ApiException.conflict("A newer analysis exists for this issue");
        }
        if (a.getStatus() != AnalysisStatus.PENDING_REVIEW) {
            throw ApiException.conflict("This analysis has already been reviewed");
        }
        return a;
    }

    private AnalysisDto toDto(AiAnalysis a, boolean cached) {
        Set<String> existing = labels.findByProjectIdOrderByNameAsc(a.getTask().getProject().getId()).stream()
                .map(l -> l.getName().toLowerCase(Locale.ROOT)).collect(Collectors.toSet());
        List<SuggestedLabel> suggested = a.getSuggestedLabels().stream()
                .map(n -> new SuggestedLabel(n, existing.contains(n))).toList();
        return new AnalysisDto(a.getId(), a.getTask().getId(), a.getStatus(), a.getSummary(), a.getSuggestedSeverity(),
                a.getSuggestedPriority(), suggested, a.getSuggestions(), a.getMissingInformation(), a.getModel(), cached,
                a.getCreatedAt(), UserSummary.from(a.getReviewedBy()), a.getReviewedAt(), a.getReviewNote(),
                a.getAcceptedFields());
    }

    static String inputHash(Task t) {
        String joined = String.join("\u0000", Objects.toString(t.getTitle(), ""), Objects.toString(t.getDescription(), ""),
                Objects.toString(t.getReproductionSteps(), ""), Objects.toString(t.getEnvironment(), ""));
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(joined.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
