"""Provider factory: picks the LLM provider from settings."""

from app.config import Settings
from app.providers.base import LLMProvider, ProviderNotConfigured
from app.providers.groq import GroqProvider
from app.providers.mock import MockProvider


def build_provider(settings: Settings) -> LLMProvider:
    """Create the provider named by LLM_PROVIDER.

    Raises ProviderNotConfigured if the provider needs settings that are missing
    (e.g. groq without GROQ_API_KEY).
    """
    if settings.llm_provider == "mock":
        return MockProvider()

    if settings.llm_provider == "groq":
        api_key = settings.groq_api_key.get_secret_value() if settings.groq_api_key else ""
        if not api_key:
            raise ProviderNotConfigured("LLM provider is not configured (GROQ_API_KEY missing)")
        return GroqProvider(
            api_key=api_key,
            model=settings.groq_model,
            base_url=settings.groq_base_url,
            timeout_seconds=settings.llm_timeout_seconds,
        )

    raise ProviderNotConfigured(f"Unknown LLM provider: {settings.llm_provider}")
