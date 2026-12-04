package com.devflow.dto;

import com.devflow.dto.UserDtos.UserSummary;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;

public final class CommentDtos {

    private CommentDtos() {
    }

    public record CommentRequest(@NotBlank @Size(max = 5000) String body) {
    }

    public record CommentDto(Long id, Long taskId, UserSummary author, String body, boolean edited,
                             boolean canEdit, boolean canDelete, Instant createdAt, Instant updatedAt) {
    }
}
