package com.devflow.config;

import com.devflow.domain.GlobalRole;
import com.devflow.domain.User;
import com.devflow.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Creates the first administrator from environment variables, only if no admin exists yet.
 * There is deliberately no hard-coded default admin account.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AdminBootstrap implements ApplicationRunner {

    private final AppProperties props;
    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        AppProperties.BootstrapAdmin cfg = props.bootstrapAdmin();
        if (cfg == null || !StringUtils.hasText(cfg.username()) || !StringUtils.hasText(cfg.password())
                || users.existsByGlobalRole(GlobalRole.ADMIN)) {
            return;
        }
        if (cfg.password().length() < 12) {
            log.warn("ADMIN_PASSWORD must be at least 12 characters; bootstrap admin not created");
            return;
        }
        if (users.existsByUsernameIgnoreCase(cfg.username())) {
            log.warn("Bootstrap admin username '{}' is already taken; not created", cfg.username());
            return;
        }
        User admin = new User();
        admin.setUsername(cfg.username());
        admin.setEmail(StringUtils.hasText(cfg.email()) ? cfg.email() : cfg.username() + "@devflow.local");
        admin.setFullName("Administrator");
        admin.setPasswordHash(passwordEncoder.encode(cfg.password()));
        admin.setGlobalRole(GlobalRole.ADMIN);
        users.save(admin);
        log.info("Bootstrap admin '{}' created", cfg.username());
    }
}
