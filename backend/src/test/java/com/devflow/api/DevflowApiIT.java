package com.devflow.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** End-to-end API tests against a real PostgreSQL (Testcontainers) with Flyway migrations applied. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Testcontainers
class DevflowApiIT {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;

    private JsonNode call(MockHttpServletRequestBuilder req, String token, Object body, int expectedStatus) throws Exception {
        if (token != null) {
            req.header("Authorization", "Bearer " + token);
        }
        if (body != null) {
            req.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        String out = mvc.perform(req).andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
        return out.isEmpty() ? null : json.readTree(out);
    }

    private JsonNode register(String prefix) throws Exception {
        String name = prefix + UUID.randomUUID().toString().substring(0, 8);
        var body = java.util.Map.of("username", name, "email", name + "@example.com",
                "password", "Passw0rd!x", "fullName", "Test " + prefix);
        return call(post("/api/auth/register"), null, body, 201);
    }

    @Test
    void unauthenticatedRequestsAreRejected() throws Exception {
        mvc.perform(get("/api/projects")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/projects").header("Authorization", "Bearer not-a-jwt"))
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.message").value("Invalid token"));
    }

    @Test
    void registerCannotSetRole() throws Exception {
        String name = "mass" + UUID.randomUUID().toString().substring(0, 6);
        var body = java.util.Map.of("username", name, "email", name + "@example.com", "password", "Passw0rd!x",
                "fullName", "M", "globalRole", "ADMIN", "status", "ACTIVE");
        JsonNode res = call(post("/api/auth/register"), null, body, 201);
        assertThat(res.at("/user/globalRole").asText()).isEqualTo("USER");
    }

    @Test
    void wrongPasswordGivesGenericError() throws Exception {
        JsonNode a = register("pw");
        var body = java.util.Map.of("usernameOrEmail", a.at("/user/username").asText(), "password", "WrongPass1");
        JsonNode res = call(post("/api/auth/login"), null, body, 401);
        assertThat(res.get("message").asText()).isEqualTo("Invalid username or password");
    }

    @Test
    void nonAdminCannotReachAdminApi() throws Exception {
        String token = register("na").get("accessToken").asText();
        call(get("/api/admin/users"), token, null, 403);
        call(get("/api/admin/stats"), token, null, 403);
    }

    @Test
    void outsiderCannotSeeOrModifyAnotherUsersProject() throws Exception {
        String owner = register("own").get("accessToken").asText();
        String outsider = register("out").get("accessToken").asText();

        JsonNode project = call(post("/api/projects"), owner, java.util.Map.of("name", "Secret project"), 201);
        long projectId = project.get("id").asLong();
        JsonNode task = call(post("/api/tasks"), owner,
                java.util.Map.of("projectId", projectId, "title", "Private task"), 201);
        long taskId = task.get("id").asLong();

        call(get("/api/projects/" + projectId), outsider, null, 404);
        call(get("/api/projects/" + projectId + "/board"), outsider, null, 404);
        call(get("/api/tasks/" + taskId), outsider, null, 404);
        call(get("/api/tasks/" + taskId + "/comments"), outsider, null, 404);
        call(post("/api/tasks"), outsider, java.util.Map.of("projectId", projectId, "title", "Injected"), 404);
        call(post("/api/issues/" + taskId + "/analyze"), outsider, null, 404);
        call(delete("/api/projects/" + projectId), outsider, null, 403);
    }

    @Test
    void kanbanMoveAndOptimisticLocking() throws Exception {
        String token = register("kb").get("accessToken").asText();
        long projectId = call(post("/api/projects"), token, java.util.Map.of("name", "Board"), 201).get("id").asLong();
        JsonNode a = call(post("/api/tasks"), token, java.util.Map.of("projectId", projectId, "title", "A"), 201);
        JsonNode b = call(post("/api/tasks"), token, java.util.Map.of("projectId", projectId, "title", "B"), 201);

        // Move B above A in TODO
        JsonNode moved = call(patch("/api/tasks/" + b.get("id").asLong() + "/move"), token,
                java.util.Map.of("status", "TODO", "afterTaskId", a.get("id").asLong(), "version", b.get("version").asLong()), 200);
        assertThat(moved.get("position").asDouble()).isLessThan(a.get("position").asDouble());

        // Using the old version again must fail with 409
        call(patch("/api/tasks/" + b.get("id").asLong() + "/move"), token,
                java.util.Map.of("status", "DONE", "version", b.get("version").asLong()), 409);

        JsonNode board = call(get("/api/projects/" + projectId + "/board"), token, null, 200);
        assertThat(board.at("/columns/TODO/0/title").asText()).isEqualTo("B");

        JsonNode history = call(get("/api/projects/" + projectId + "/activity"), token, null, 200);
        assertThat(history.get("totalElements").asLong()).isGreaterThanOrEqualTo(3);
    }

    @Test
    void refreshTokenRotationDetectsReuse() throws Exception {
        JsonNode auth = register("rt");
        String refresh = auth.get("refreshToken").asText();
        JsonNode rotated = call(post("/api/auth/refresh"), null, java.util.Map.of("refreshToken", refresh), 200);
        assertThat(rotated.get("refreshToken").asText()).isNotEqualTo(refresh);

        // Replaying the old token is treated as theft: rejected, and the new token is revoked too.
        call(post("/api/auth/refresh"), null, java.util.Map.of("refreshToken", refresh), 401);
        call(post("/api/auth/refresh"), null, java.util.Map.of("refreshToken", rotated.get("refreshToken").asText()), 401);
        // ...and the access token issued before is invalidated (token version bumped).
        call(get("/api/users/me"), rotated.get("accessToken").asText(), null, 401);
    }
}
