"""Provider interface and the errors providers may raise.

Each error carries the HTTP status the /analyze endpoint should return, so the
mapping from "what went wrong with the LLM" to "what the backend sees" lives in
one place and matches the contract (502 / 503 / 504).
"""

from abc import ABC, abstractmethod

from app.schemas import AnalysisResult, AnalyzeRequest


class ProviderError(Exception):
    """Base class. ``public_message`` is safe to return to the caller."""

    status_code = 503
    outcome = "error"  # short value used in logs
    public_message = "LLM provider error"

    def __init__(self, public_message: str | None = None):
        if public_message:
            self.public_message = public_message
        super().__init__(self.public_message)


class ProviderNotConfigured(ProviderError):
    status_code = 503
    outcome = "not_configured"
    public_message = "LLM provider is not configured"


class ProviderUnavailable(ProviderError):
    status_code = 503
    outcome = "unavailable"
    public_message = "LLM provider is unreachable"


class ProviderTimeout(ProviderError):
    status_code = 504
    outcome = "timeout"
    public_message = "LLM provider timed out"


class ProviderBadOutput(ProviderError):
    status_code = 502
    outcome = "bad_output"
    public_message = "LLM returned malformed output twice"


class LLMProvider(ABC):
    """Something that turns an issue into a validated AnalysisResult."""

    #: Short provider name, e.g. "groq" (used in logs and /health).
    name: str
    #: Model identifier returned in the response's "model" field.
    model: str

    @abstractmethod
    async def analyze(self, request: AnalyzeRequest) -> AnalysisResult:
        """Analyze one issue. Raises a ProviderError subclass on failure."""

    async def aclose(self) -> None:
        """Release resources (HTTP connections). Default: nothing to do."""
