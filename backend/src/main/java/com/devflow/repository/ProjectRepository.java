package com.devflow.repository;

import com.devflow.domain.Project;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ProjectRepository extends JpaRepository<Project, Long> {

    @Query("""
            select p from Project p
            where p.id in (select m.project.id from ProjectMember m where m.user.id = :userId)
              and (:includeArchived = true or p.archived = false)
            order by p.updatedAt desc
            """)
    List<Project> findForMember(@Param("userId") Long userId, @Param("includeArchived") boolean includeArchived);

    @Query("select p from Project p where (:includeArchived = true or p.archived = false) order by p.updatedAt desc")
    List<Project> findAllVisible(@Param("includeArchived") boolean includeArchived);

    @Query("select m.project.id from ProjectMember m where m.user.id = :userId")
    List<Long> findIdsForMember(@Param("userId") Long userId);

    @Query("select p.id from Project p")
    List<Long> findAllIds();
}
