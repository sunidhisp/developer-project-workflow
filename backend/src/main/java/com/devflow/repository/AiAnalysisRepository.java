package com.devflow.repository;

import com.devflow.domain.AiAnalysis;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface AiAnalysisRepository extends JpaRepository<AiAnalysis, Long> {

    Optional<AiAnalysis> findFirstByTaskIdOrderByIdDesc(Long taskId);

    long countByCreatedAtAfter(Instant since);

    @Query("""
            select a.task.id, a.status from AiAnalysis a
            where a.task.id in :ids
              and a.id = (select max(a2.id) from AiAnalysis a2 where a2.task.id = a.task.id)
            """)
    List<Object[]> latestStatusByTaskIds(@Param("ids") Collection<Long> ids);
}
