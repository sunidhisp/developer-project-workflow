package com.devflow.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** AI suggestions for an issue. Stored separately; the task only changes when a manager approves. */
@Entity
@Table(name = "ai_analysis")
@Getter
@Setter
@NoArgsConstructor
public class AiAnalysis {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "task_id")
    private Task task;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AnalysisStatus status = AnalysisStatus.PENDING_REVIEW;

    @Column(length = 200)
    private String summary;

    @Enumerated(EnumType.STRING)
    @Column(name = "suggested_severity")
    private Severity suggestedSeverity;

    @Enumerated(EnumType.STRING)
    @Column(name = "suggested_priority")
    private Priority suggestedPriority;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "suggested_labels", nullable = false)
    private List<String> suggestedLabels = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false)
    private List<String> suggestions = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "missing_information", nullable = false)
    private List<String> missingInformation = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "accepted_fields", nullable = false)
    private List<String> acceptedFields = new ArrayList<>();

    @Column(length = 100)
    private String model;

    @Column(name = "input_hash", nullable = false, length = 64)
    private String inputHash;

    @Column(name = "injection_suspected", nullable = false)
    private boolean injectionSuspected;

    @Column(name = "latency_ms")
    private Integer latencyMs;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "requested_by")
    private User requestedBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;

    @Column(name = "reviewed_at")
    private Instant reviewedAt;

    @Column(name = "review_note", length = 500)
    private String reviewNote;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();
}
