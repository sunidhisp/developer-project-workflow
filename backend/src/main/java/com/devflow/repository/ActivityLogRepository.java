package com.devflow.repository;

import com.devflow.domain.ActivityLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ActivityLogRepository extends JpaRepository<ActivityLog, Long> {

    @EntityGraph(attributePaths = {"actor"})
    Page<ActivityLog> findByProjectIdOrderByCreatedAtDescIdDesc(Long projectId, Pageable pageable);

    @EntityGraph(attributePaths = {"actor"})
    List<ActivityLog> findByTaskIdOrderByCreatedAtAscIdAsc(Long taskId);

    @EntityGraph(attributePaths = {"actor"})
    Page<ActivityLog> findAllByOrderByCreatedAtDescIdDesc(Pageable pageable);
}
