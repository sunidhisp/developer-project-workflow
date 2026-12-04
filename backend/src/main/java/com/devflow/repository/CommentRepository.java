package com.devflow.repository;

import com.devflow.domain.Comment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface CommentRepository extends JpaRepository<Comment, Long> {

    @Query("select c from Comment c left join fetch c.author where c.task.id = :taskId order by c.createdAt asc")
    List<Comment> findByTaskId(@Param("taskId") Long taskId);

    @Query("select c.task.id, count(c) from Comment c where c.task.id in :ids group by c.task.id")
    List<Object[]> countByTaskIds(@Param("ids") Collection<Long> ids);
}
