package com.devflow.service;

import com.devflow.domain.Task;
import com.devflow.domain.TaskStatus;
import com.devflow.dto.TaskDtos.TaskFilter;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** Builds a type-safe Criteria query from optional filters. Values are bound parameters, never concatenated SQL. */
public final class TaskSpecifications {

    private TaskSpecifications() {
    }

    public static Specification<Task> forProject(Long projectId, TaskFilter f) {
        return (root, query, cb) -> {
            List<Predicate> p = new ArrayList<>();
            p.add(cb.equal(root.get("project").get("id"), projectId));
            if (f.status() != null) {
                p.add(cb.equal(root.get("status"), f.status()));
            }
            if (f.priority() != null) {
                p.add(cb.equal(root.get("priority"), f.priority()));
            }
            if (f.type() != null) {
                p.add(cb.equal(root.get("type"), f.type()));
            }
            if (f.assigneeId() != null) {
                p.add(cb.equal(root.get("assignee").get("id"), f.assigneeId()));
            }
            if (f.labelId() != null) {
                p.add(cb.equal(root.join("labels").get("id"), f.labelId()));
                query.distinct(true);
            }
            String q = TextUtils.escapeLike(f.q());
            if (!q.isEmpty()) {
                String pattern = "%" + q + "%";
                p.add(cb.or(cb.like(cb.lower(root.<String>get("title")), pattern, '!'),
                        cb.like(cb.lower(root.<String>get("description")), pattern, '!')));
            }
            if (Boolean.TRUE.equals(f.overdue())) {
                p.add(cb.lessThan(root.<LocalDate>get("dueDate"), LocalDate.now()));
                p.add(cb.notEqual(root.get("status"), TaskStatus.DONE));
            }
            return cb.and(p.toArray(Predicate[]::new));
        };
    }
}
