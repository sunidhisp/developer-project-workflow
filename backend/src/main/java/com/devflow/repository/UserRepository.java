package com.devflow.repository;

import com.devflow.domain.AccountStatus;
import com.devflow.domain.GlobalRole;
import com.devflow.domain.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    Optional<User> findByUsernameIgnoreCase(String username);

    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByUsernameIgnoreCase(String username);

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByGlobalRole(GlobalRole role);

    long countByStatus(AccountStatus status);

    /** All values are bound parameters, so user input can never change the query (no SQL injection). */
    @Query("""
            select u from User u
            where (:q = '' or lower(u.username) like lower(concat('%', :q, '%')) escape '!'
                           or lower(u.fullName) like lower(concat('%', :q, '%')) escape '!'
                           or lower(u.email)    like lower(concat('%', :q, '%')) escape '!')
            order by u.username
            """)
    Page<User> search(@Param("q") String q, Pageable pageable);

    @Query("""
            select u from User u
            where u.status = com.devflow.domain.AccountStatus.ACTIVE
              and (lower(u.username) like lower(concat(:q, '%')) escape '!'
                   or lower(u.fullName) like lower(concat('%', :q, '%')) escape '!')
            order by u.username
            """)
    List<User> searchActive(@Param("q") String q, Pageable pageable);
}
