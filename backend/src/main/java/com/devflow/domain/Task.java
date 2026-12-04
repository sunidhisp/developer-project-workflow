package com.devflow.domain;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;

/** A unit of work. Bugs ("issues") are tasks with type = BUG plus the bug-only fields. */
@Entity
@Table(name = "tasks")
@Getter
@Setter
@NoArgsConstructor
public class Task extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "project_id")
    private Project project;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TaskType type = TaskType.TASK;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(columnDefinition = "text")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private TaskStatus status = TaskStatus.TODO;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Priority priority = Priority.MEDIUM;

    // ---- bug-only fields
    @Enumerated(EnumType.STRING)
    private Severity severity;

    @Column(name = "reproduction_steps", columnDefinition = "text")
    private String reproductionSteps;

    @Column(length = 500)
    private String environment;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "assignee_id")
    private User assignee;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reporter_id")
    private User reporter;

    @Column(name = "due_date")
    private LocalDate dueDate;

    /** Fractional rank inside a Kanban column (lower = higher up). */
    @Column(nullable = false)
    private double position;

    @ManyToMany
    @JoinTable(name = "task_labels",
            joinColumns = @JoinColumn(name = "task_id"),
            inverseJoinColumns = @JoinColumn(name = "label_id"))
    private Set<Label> labels = new HashSet<>();

    /** Optimistic lock: two people editing the same card cannot silently overwrite each other. */
    @Version
    private long version;

    public boolean isBug() {
        return type == TaskType.BUG;
    }

    public boolean isOverdue() {
        return dueDate != null && status != TaskStatus.DONE && dueDate.isBefore(LocalDate.now());
    }
}
