package com.devflow.repository;

import com.devflow.domain.Label;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface LabelRepository extends JpaRepository<Label, Long> {

    List<Label> findByProjectIdOrderByNameAsc(Long projectId);

    List<Label> findByProjectIdAndIdIn(Long projectId, Collection<Long> ids);

    Optional<Label> findByProjectIdAndNameIgnoreCase(Long projectId, String name);

    boolean existsByProjectIdAndNameIgnoreCase(Long projectId, String name);

    Optional<Label> findByIdAndProjectId(Long id, Long projectId);
}
