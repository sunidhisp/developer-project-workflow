"""The analysis use case: injection check -> provider call (rate-capped) -> response.

Kept separate from main.py so the eval harness can use exactly the same logic
without going through HTTP.
"""

import asyncio
import logging
import time

from app.providers.base import LLMProvider, ProviderError
from app.schemas import AnalyzeRequest, AnalyzeResponse
from app.security import detect_prompt_injection, log_injection_warning

logger = logging.getLogger(__name__)


class IssueAnalyzer:
    def __init__(self, provider: LLMProvider, max_concurrent_calls: int = 4):
        self.provider = provider
        # At most N provider calls at once; extra requests wait their turn.
        # This protects the LLM quota (and our memory) during bursts.
        self._semaphore = asyncio.Semaphore(max_concurrent_calls)

    async def analyze(self, request: AnalyzeRequest) -> AnalyzeResponse:
        """Analyze one issue. Raises ProviderError subclasses on failure."""
        user_texts = [request.title, request.description,
                      request.reproduction_steps or "", request.environment or ""]
        matched_patterns = detect_prompt_injection(*user_texts)
        if matched_patterns:
            log_injection_warning(user_texts, matched_patterns)

        started = time.perf_counter()
        outcome = "success"
        try:
            async with self._semaphore:
                result = await self.provider.analyze(request)
        except ProviderError as exc:
            outcome = exc.outcome
            raise
        except Exception:
            outcome = "internal_error"
            raise
        finally:
            # Only metadata is logged: never the issue text and never keys.
            logger.info(
                "analysis_finished",
                extra={"fields": {
                    "provider": self.provider.name,
                    "model": self.provider.model,
                    "latency_ms": round((time.perf_counter() - started) * 1000),
                    "outcome": outcome,
                    "injection_suspected": bool(matched_patterns),
                    "description_length": len(request.description),
                }},
            )

        return AnalyzeResponse(
            **result.model_dump(),
            model=self.provider.model,
            injection_suspected=bool(matched_patterns),
        )
