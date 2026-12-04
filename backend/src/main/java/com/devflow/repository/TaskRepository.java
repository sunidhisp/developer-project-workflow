package com.devflow.repository;

import com.devflow.domain.Task;
import com.devflow.domain.TaskStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

public interface TaskRepository extends JpaRepository<Task, Long>, JpaSpecificationExecutor<Task> {

    List<Task> findByProjectIdAndStatusOrderByPositionAsc(Long projectId, TaskStatus status);

    @Query("select coalesce(max(t.position), 0) from Task t where t.project.id = :projectId and t.status = :status")
    double maxPosition(@Param("projectId") Long projectId, @Param("status") TaskStatus status);

    @Query("""
            select t from Task t join t.project p
            where t.assignee.id = :userId and p.archived = false
              and (:status is null or t.status = :status)
            order by t.dueDate asc nulls last, t.id desc
            """)
    List<Task> findAssignedTo(@Param("userId") Long userId, @Param("status") TaskStatus status);

    /** Bulk unassign when a member leaves. "versioned" makes Hibernate bump the optimistic-lock version. */
    @Modifying
    @Query("update versioned Task t set t.assignee = null where t.project.id = :projectId and t.assignee.id = :userId")
    int unassignAll(@Param("projectId") Long projectId, @Param("userId") Long userId);

    // ---------------------------------------------------------------- aggregates for dashboard / summaries
    @Query("select t.status, count(t) from Task t where t.project.id in :ids group by t.status")
    List<Object[]> countByStatus(@Param("ids") Collection<Long> ids);

    @Query("select t.priority, count(t) from Task t where t.project.id in :ids group by t.priority")
    List<Object[]> countByPriority(@Param("ids") Collection<Long> ids);

    @Query("""
            select count(t) from Task t
            where t.project.id in :ids and t.status <> com.devflow.domain.TaskStatus.DONE and t.dueDate < :today
            """)
    long countOverdue(@Param("ids") Collection<Long> ids, @Param("today") LocalDate today);

    @Query("""
            select t.assignee.id, t.assignee.username, t.assignee.fullName, t.status, count(t)
            from Task t where t.project.id in :ids and t.assignee is not null
            group by t.assignee.id, t.assignee.username, t.assignee.fullName, t.status
            """)
    List<Object[]> workload(@Param("ids") Collection<Long> ids);

    @Query("select t.project.id, t.status, count(t) from Task t where t.project.id in :ids group by t.project.id, t.status")
    List<Object[]> countByProjectAndStatus(@Param("ids") Collection<Long> ids);


    // ---------------------------------------------------------------- duplicate detection (pg_trgm)
    interface SimilarRow {
        Long getId();
        String getTitle();
        String getType();
        String getStatus();
        Double getSimilarity();
    }

    @Query(value = """
            select t.id as id, t.title as title, t.type as type, t.status as status,
                   cast(similarity(t.title, :title) as double precision) as similarity
            from tasks t
            where t.project_id = :projectId and t.id <> :taskId and similarity(t.title, :title) > 0.3
            order by similarity desc
            limit 5
            """, nativeQuery = true)
    List<SimilarRow> findSimilar(@Param("projectId") Long projectId, @Param("taskId") Long taskId,
                                 @Param("title") String title);
}
