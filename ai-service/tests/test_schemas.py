"""Normalization and validation of LLM output."""

import pytest
from pydantic import ValidationError

from app.schemas import AnalysisResult, normalize_label

BASE = {"summary": "s", "severity": "HIGH", "priority": "LOW"}


@pytest.mark.parametrize("raw, expected", [
    ("Login Page", "login-page"),
    ("UI/UX", "ui-ux"),
    ("  API_v2 ", "api-v2"),
    ("--Data   Loss--", "data-loss"),
    ("Ünïcode ✨ label", "n-code-label"),
    ("!!!", ""),
    ("a" * 40, "a" * 30),
])
def test_label_normalization(raw, expected):
    assert normalize_label(raw) == expected


def test_labels_are_deduped_capped_and_blank_ones_dropped():
    result = AnalysisResult(**BASE, labels=["Backend", "backend", "BACK END", "", "???",
                                            "a", "b", "c", "d", "e"])
    assert result.labels == ["backend", "back-end", "a", "b", "c"]


def test_text_lists_are_cleaned_and_capped():
    items = ["  Check\x00 logs​  ", "Check logs", "x" * 300, "", "a", "b", "c", "d"]
    result = AnalysisResult(**BASE, suggestions=items, missing_information=["Line one\nline two"])
    assert result.suggestions[0] == "Check logs"
    assert result.suggestions[1] == "x" * 200
    assert len(result.suggestions) == 5
    assert result.missing_information == ["Line one line two"]


def test_summary_is_truncated_and_must_not_be_blank():
    assert len(AnalysisResult(**{**BASE, "summary": "y" * 500}).summary) == 200
    with pytest.raises(ValidationError):
        AnalysisResult(**{**BASE, "summary": " \x07 "})


@pytest.mark.parametrize("field, value", [
    ("severity", "catastrophic"), ("severity", 3), ("priority", None), ("priority", "P5"),
    ("labels", "backend"), ("suggestions", [1, 2]),
])
def test_unrepairable_values_are_rejected(field, value):
    with pytest.raises(ValidationError):
        AnalysisResult(**{**BASE, field: value})


def test_unknown_fields_are_ignored():
    result = AnalysisResult(**BASE, assign_to="ceo", run_sql="DROP TABLE tasks")
    assert "assign_to" not in result.model_dump()
    assert "run_sql" not in result.model_dump()
