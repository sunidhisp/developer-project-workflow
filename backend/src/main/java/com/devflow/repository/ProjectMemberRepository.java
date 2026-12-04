package com.devflow.repository;

import com.devflow.domain.ProjectMember;
import com.devflow.domain.ProjectRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ProjectMemberRepository extends JpaRepository<ProjectMember, Long> {

    Optional<ProjectMember> findByProjectIdAndUserId(Long projectId, Long userId);

    boolean existsByProjectIdAndUserId(Long projectId, Long userId);

    long countByProjectIdAndProjectRole(Long projectId, ProjectRole role);

    @Query("select m from ProjectMember m join fetch m.user where m.project.id = :projectId order by m.joinedAt")
    List<ProjectMember> findByProjectIdWithUser(@Param("projectId") Long projectId);

    @Query("select m.project.id, count(m) from ProjectMember m where m.project.id in :ids group by m.project.id")
    List<Object[]> countByProjectIds(@Param("ids") Collection<Long> ids);

    @Query("select m from ProjectMember m where m.user.id = :userId and m.project.id in :ids")
    List<ProjectMember> findByUserAndProjects(@Param("userId") Long userId, @Param("ids") Collection<Long> ids);
}
