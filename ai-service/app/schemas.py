"""Request/response models for the internal /analyze contract.

Two directions, two philosophies:

* **Input** (from our own backend) is validated strictly: anything out of bounds
  is rejected with 422 so the caller learns about the problem.
* **LLM output** is untrusted and a bit messy, so it is *normalized* where the
  intent is clear (``"urgent"`` -> ``CRITICAL``, ``"Login Page"`` -> ``login-page``,
  over-long text is cut) and rejected only when it cannot be repaired
  (e.g. severity ``"catastrophic"``). Unknown fields are dropped.
"""

import re
import unicodedata
from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

Level = Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"]
LEVELS: tuple[str, ...] = ("CRITICAL", "HIGH", "MEDIUM", "LOW")

MAX_SUMMARY_CHARS = 200
MAX_LIST_ITEMS = 5
MAX_ITEM_CHARS = 200
MAX_LABELS = 5
MAX_LABEL_CHARS = 30

# Words an LLM commonly uses instead of our four levels.
LEVEL_SYNONYMS: dict[str, str] = {
    "critical": "CRITICAL", "urgent": "CRITICAL", "blocker": "CRITICAL",
    "showstopper": "CRITICAL", "severe": "CRITICAL", "highest": "CRITICAL", "p0": "CRITICAL",
    "high": "HIGH", "major": "HIGH", "important": "HIGH", "p1": "HIGH",
    "medium": "MEDIUM", "moderate": "MEDIUM", "normal": "MEDIUM", "p2": "MEDIUM",
    "low": "LOW", "minor": "LOW", "trivial": "LOW", "cosmetic": "LOW", "lowest": "LOW", "p3": "LOW",
}


# --------------------------------------------------------------------------- #
# Input: what the backend sends us
# --------------------------------------------------------------------------- #

# strip_whitespace runs before the length checks, so "   " fails min_length=1.
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Description = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=10_000)]
OptionalText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=5_000)]
ExistingLabel = Annotated[str, StringConstraints(strip_whitespace=True, max_length=100)]


class AnalyzeRequest(BaseModel):
    title: Title
    description: Description
    reproduction_steps: OptionalText | None = None
    environment: OptionalText | None = None
    existing_labels: list[ExistingLabel] = Field(default_factory=list, max_length=100)

    @field_validator("reproduction_steps", "environment")
    @classmethod
    def blank_to_none(cls, value: str | None) -> str | None:
        """Treat an empty optional field the same as a missing one."""
        return value or None

    @field_validator("existing_labels")
    @classmethod
    def drop_blank_labels(cls, labels: list[str]) -> list[str]:
        return [label for label in labels if label]


# --------------------------------------------------------------------------- #
# Normalization helpers for LLM output
# --------------------------------------------------------------------------- #

def strip_control_chars(text: str) -> str:
    """Remove control/format characters (keeping none of them) and collapse whitespace.

    Unicode category "C*" covers ASCII control codes, zero-width characters,
    bidi overrides, etc. Newlines and tabs become plain spaces.
    """
    text = text.replace("\n", " ").replace("\t", " ").replace("\r", " ")
    cleaned = "".join(ch for ch in text if not unicodedata.category(ch).startswith("C"))
    return " ".join(cleaned.split())


def normalize_level(value: Any) -> str:
    """Map a severity/priority value to one of CRITICAL/HIGH/MEDIUM/LOW or raise ValueError."""
    if not isinstance(value, str):
        raise ValueError("level must be a string")
    key = value.strip().lower()
    if key in LEVEL_SYNONYMS:
        return LEVEL_SYNONYMS[key]
    raise ValueError(f"unknown level, expected one of {', '.join(LEVELS)}")


def normalize_label(raw: str) -> str:
    """Turn any label into lowercase kebab-case using only [a-z0-9-], max 30 chars.

    "Login Page" -> "login-page", "UI/UX" -> "ui-ux", "  API_v2 " -> "api-v2".
    Returns "" if nothing usable is left.
    """
    label = re.sub(r"[^a-z0-9]+", "-", raw.lower()).strip("-")
    return label[:MAX_LABEL_CHARS].rstrip("-")


def normalize_labels(raw_labels: list[str]) -> list[str]:
    """Normalize, drop empties, de-duplicate (keeping order) and keep at most 5."""
    result: list[str] = []
    for raw in raw_labels:
        label = normalize_label(raw)
        if label and label not in result:
            result.append(label)
    return result[:MAX_LABELS]


def clean_text_list(items: list[str]) -> list[str]:
    """Clean each item, drop empties and duplicates, cut to 200 chars, keep at most 5."""
    result: list[str] = []
    for item in items:
        text = strip_control_chars(item)[:MAX_ITEM_CHARS].strip()
        if text and text not in result:
            result.append(text)
    return result[:MAX_LIST_ITEMS]


def _require_list_of_strings(value: Any) -> list[str]:
    if not isinstance(value, list) or not all(isinstance(item, str) for item in value):
        raise ValueError("must be a list of strings")
    return value


# --------------------------------------------------------------------------- #
# Output: what a provider produces (validated and normalized)
# --------------------------------------------------------------------------- #

class AnalysisResult(BaseModel):
    """The analysis fields every provider must produce.

    ``extra="ignore"`` silently drops anything else the LLM invents
    (``assign_to``, ``delete_task``...), so model output can never smuggle
    extra actions or data through to the backend.
    """

    model_config = ConfigDict(extra="ignore")

    summary: str
    severity: Level
    priority: Level
    labels: list[str] = Field(default_factory=list)
    suggestions: list[str] = Field(default_factory=list)
    missing_information: list[str] = Field(default_factory=list)

    @field_validator("summary", mode="before")
    @classmethod
    def clean_summary(cls, value: Any) -> str:
        if not isinstance(value, str):
            raise ValueError("summary must be a string")
        text = strip_control_chars(value)[:MAX_SUMMARY_CHARS].strip()
        if not text:
            raise ValueError("summary must not be empty")
        return text

    @field_validator("severity", "priority", mode="before")
    @classmethod
    def clean_level(cls, value: Any) -> str:
        return normalize_level(value)

    @field_validator("labels", mode="before")
    @classmethod
    def clean_labels(cls, value: Any) -> list[str]:
        return normalize_labels(_require_list_of_strings(value))

    @field_validator("suggestions", "missing_information", mode="before")
    @classmethod
    def clean_lists(cls, value: Any) -> list[str]:
        return clean_text_list(_require_list_of_strings(value))


class AnalyzeResponse(AnalysisResult):
    """The 200 response body: the analysis plus metadata added by this service."""

    model: str
    injection_suspected: bool


class HealthResponse(BaseModel):
    status: str
    provider: str
