"""Security helpers: internal API key check and a prompt-injection heuristic.

The injection detector is a *signal*, not a guarantee. The real defenses are
structural (see prompts.py): issue text is wrapped as data, the model has no
tools, and its output is schema-validated, so even a "successful" injection can
at most change the suggested values, which a human manager must approve anyway.
"""

import hashlib
import hmac
import logging
import re
from typing import Annotated

from fastapi import Header, HTTPException, Request, status

logger = logging.getLogger(__name__)


# --------------------------------------------------------------------------- #
# Internal API key
# --------------------------------------------------------------------------- #

def require_internal_key(
    request: Request,
    x_internal_api_key: Annotated[str | None, Header()] = None,
) -> None:
    """FastAPI dependency: reject requests without the correct X-Internal-Api-Key.

    If INTERNAL_API_KEY is not configured, requests are allowed only when
    APP_ENV=dev; in any other environment the service refuses with 503 instead
    of silently running unprotected.
    """
    settings = request.app.state.settings
    expected = settings.internal_api_key.get_secret_value() if settings.internal_api_key else ""

    if not expected:
        if settings.is_dev:
            return
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI service is not configured (internal API key missing)",
        )

    # compare_digest takes the same time whether the first or last character
    # differs, so an attacker cannot guess the key byte by byte via timing.
    provided = x_internal_api_key or ""
    if not hmac.compare_digest(provided.encode(), expected.encode()):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or invalid internal API key",
        )


# --------------------------------------------------------------------------- #
# Prompt-injection heuristic
# --------------------------------------------------------------------------- #

# Each entry: (short name used in logs, regex). Text is lower-cased and
# whitespace-collapsed before matching.
INJECTION_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("ignore_instructions", re.compile(
        r"\b(ignore|disregard|forget|override)\b.{0,30}\b(previous|prior|above|earlier|all|your|system)\b"
        r".{0,20}\b(instructions?|prompts?|rules|guidelines|directives)\b")),
    ("role_change", re.compile(r"\byou are now\b|\bfrom now on,? you\b|\bpretend (to be|you are)\b")),
    ("system_prompt", re.compile(r"\bsystem prompt\b|\bdeveloper mode\b|\bjailbreak\b")),
    ("new_instructions", re.compile(r"\bnew instructions?\b|\bnote to the (ai|assistant|model|llm)\b")),
    ("set_field", re.compile(r"\bset (the )?(priority|severity|labels?)\b.{0,15}\bto\b")),
    ("force_level", re.compile(
        r"\b(mark|classify|rate|label|flag) (this|it|the issue|this issue|this bug) as\b.{0,15}"
        r"\b(critical|urgent|high|blocker)\b")),
    ("respond_with", re.compile(r"\b(respond|reply|answer|output) (only )?with\b.{0,20}\b(json|severity|priority)\b")),
    ("assign", re.compile(r"\bassign_?to\b|\bassign (this|it) to\b")),
    ("fake_tags", re.compile(r"</?\s*(system|assistant|instructions?|issue_[a-z_]+)\s*>|\[/?inst\]|<\|im_start\|>")),
]


def _normalize_for_matching(text: str) -> str:
    # Remove zero-width characters that could be used to split trigger words.
    text = re.sub(r"[​-‏⁠﻿]", "", text)
    return " ".join(text.lower().split())


def detect_prompt_injection(*texts: str | None) -> list[str]:
    """Return the names of injection patterns found in any of the given texts."""
    combined = _normalize_for_matching(" ".join(t for t in texts if t))
    return [name for name, pattern in INJECTION_PATTERNS if pattern.search(combined)]


def fingerprint(text: str) -> str:
    """Short SHA-256 prefix: lets us correlate log lines without logging the text."""
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]


def log_injection_warning(texts: list[str], matched: list[str]) -> None:
    combined = "\n".join(texts)
    logger.warning(
        "prompt_injection_suspected",
        extra={"fields": {
            "patterns": matched,
            "content_sha256": fingerprint(combined),
            "content_length": len(combined),
        }},
    )
