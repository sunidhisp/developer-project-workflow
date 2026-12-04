"""Sanity checks for the offline heuristic provider and the concurrency cap."""

import asyncio

from app.analyzer import IssueAnalyzer
from app.providers.base import LLMProvider
from app.providers.mock import MockProvider
from app.schemas import AnalysisResult, AnalyzeRequest


async def analyze(**fields):
    return await MockProvider().analyze(AnalyzeRequest(**fields))


async def test_data_loss_is_critical():
    result = await analyze(title="Deleting a board wiped all tasks",
                           description="All tasks were deleted from the database, data loss for the team.")
    assert result.severity == "CRITICAL"
    assert "data-loss" in result.labels


async def test_crash_is_high_and_labeled():
    result = await analyze(title="App crashes when opening settings",
                           description="The Android app crashes every time I open settings.")
    assert result.severity == "HIGH"
    assert {"crash", "mobile"} <= set(result.labels)


async def test_typo_is_low():
    result = await analyze(title="Typo on the pricing page", description="'Montly' should be 'Monthly'.")
    assert (result.severity, result.priority) == ("LOW", "LOW")


async def test_existing_labels_mentioned_in_text_are_used():
    result = await analyze(title="Billing widget broken",
                           description="The billing-widget fails to render for team plans.",
                           existing_labels=["billing-widget", "unrelated"])
    assert "billing-widget" in result.labels
    assert "unrelated" not in result.labels


async def test_missing_information_reflects_what_is_absent():
    vague = await analyze(title="Something is wrong", description="It does not work.")
    assert len(vague.missing_information) == 4

    complete = await analyze(
        title="Save fails",
        description="Expected the task to save, but got error 'HTTP 500' in the console.",
        reproduction_steps="1. Open task 2. Click save",
        environment="Firefox 132 on Windows 11",
    )
    assert complete.missing_information == []


async def test_mock_is_deterministic():
    fields = {"title": "Slow dashboard", "description": "Dashboard takes 12 seconds to load."}
    assert await analyze(**fields) == await analyze(**fields)


class SlowProvider(LLMProvider):
    """Counts how many analyze() calls run at the same time."""

    name, model = "slow", "slow-1"

    def __init__(self):
        self.running = 0
        self.max_running = 0

    async def analyze(self, request: AnalyzeRequest) -> AnalysisResult:
        self.running += 1
        self.max_running = max(self.max_running, self.running)
        await asyncio.sleep(0.01)
        self.running -= 1
        return AnalysisResult(summary="s", severity="LOW", priority="LOW")


async def test_concurrent_llm_calls_are_capped():
    provider = SlowProvider()
    analyzer = IssueAnalyzer(provider, max_concurrent_calls=4)
    request = AnalyzeRequest(title="t", description="d")

    await asyncio.gather(*(analyzer.analyze(request) for _ in range(12)))

    assert provider.max_running == 4
