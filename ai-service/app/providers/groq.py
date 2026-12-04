"""Groq provider: calls Groq's OpenAI-compatible /chat/completions endpoint.

Error mapping (see providers/base.py for the HTTP codes):
  * request timed out                       -> ProviderTimeout     (504)
  * connection error, 5xx, 429, auth error  -> ProviderUnavailable (503)
  * reply is not valid JSON / fails schema  -> retry once with a nudge,
                                               then ProviderBadOutput (502)
"""

import json
import logging
from typing import Any

import httpx
from pydantic import ValidationError

from app.prompts import RETRY_NUDGE, build_messages
from app.providers.base import (
    LLMProvider,
    ProviderBadOutput,
    ProviderTimeout,
    ProviderUnavailable,
)
from app.schemas import AnalysisResult, AnalyzeRequest

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 2  # first try + one retry for invalid output


class InvalidLLMOutput(Exception):
    """The model answered, but the answer is unusable. ``reason`` is safe to log."""

    def __init__(self, reason: str):
        self.reason = reason
        super().__init__(reason)


def parse_llm_output(content: str) -> AnalysisResult:
    """Parse the model's text reply into a validated AnalysisResult.

    Raises InvalidLLMOutput. The reason never contains the model's text, only
    *which* fields were wrong, because the text could echo user content.
    """
    try:
        data = json.loads(content)
    except (json.JSONDecodeError, TypeError):
        raise InvalidLLMOutput("not valid JSON") from None
    if not isinstance(data, dict):
        raise InvalidLLMOutput("JSON is not an object")
    try:
        return AnalysisResult.model_validate(data)
    except ValidationError as exc:
        bad_fields = sorted({".".join(str(part) for part in err["loc"]) for err in exc.errors()})
        raise InvalidLLMOutput(f"schema validation failed: {', '.join(bad_fields)}") from None


class GroqProvider(LLMProvider):
    name = "groq"

    def __init__(
        self,
        api_key: str,
        model: str,
        base_url: str,
        timeout_seconds: float,
        client: httpx.AsyncClient | None = None,
    ):
        self.model = model
        self._api_key = api_key
        # One shared client = connection pooling. Tests pass their own client
        # built on httpx.MockTransport so no real network call is ever made.
        self._client = client or httpx.AsyncClient(base_url=base_url, timeout=timeout_seconds)

    async def aclose(self) -> None:
        await self._client.aclose()

    async def analyze(self, request: AnalyzeRequest) -> AnalysisResult:
        messages = build_messages(request)

        for attempt in range(1, MAX_ATTEMPTS + 1):
            content = await self._chat(messages)
            try:
                return parse_llm_output(content)
            except InvalidLLMOutput as exc:
                logger.warning(
                    "llm_output_invalid",
                    extra={"fields": {"attempt": attempt, "reason": exc.reason}},
                )
                # Show the model its own bad reply and ask again, more strictly.
                messages = messages + [
                    {"role": "assistant", "content": content[:2000]},
                    {"role": "user", "content": RETRY_NUDGE},
                ]

        raise ProviderBadOutput()

    async def _chat(self, messages: list[dict[str, str]]) -> str:
        """One /chat/completions call. Returns the reply text or raises.

        Raises ProviderTimeout / ProviderUnavailable for transport problems.
        Returns "" when the reply has no usable content, which the caller then
        treats as invalid output (and retries).
        """
        payload: dict[str, Any] = {
            "model": self.model,
            "messages": messages,
            "temperature": 0.2,
            "response_format": {"type": "json_object"},
        }
        headers = {"Authorization": f"Bearer {self._api_key}"}

        try:
            response = await self._client.post("/chat/completions", json=payload, headers=headers)
        except httpx.TimeoutException:
            raise ProviderTimeout() from None
        except httpx.TransportError as exc:  # DNS failure, connection refused, reset...
            logger.error("llm_connection_error", extra={"fields": {"error_type": type(exc).__name__}})
            raise ProviderUnavailable() from None

        if response.status_code == 400 and "json_validate_failed" in response.text:
            # Groq's JSON mode rejects replies that are not valid JSON with a 400.
            # That is a bad-output case, so let the caller retry.
            return ""
        if response.status_code >= 400:
            logger.error("llm_http_error", extra={"fields": {"status_code": response.status_code}})
            raise ProviderUnavailable()

        try:
            content = response.json()["choices"][0]["message"]["content"]
        except (ValueError, KeyError, IndexError, TypeError):
            return ""
        return content if isinstance(content, str) else ""
