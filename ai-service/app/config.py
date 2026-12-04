"""Application settings, read from environment variables (and an optional .env file).

pydantic-settings maps each field to an env var with the same name in upper case,
e.g. ``llm_provider`` <- ``LLM_PROVIDER``. Secrets use ``SecretStr`` so they are
masked as ``**********`` if a settings object is ever printed or logged.
"""

from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # "dev" relaxes one safety check: /analyze may run without INTERNAL_API_KEY.
    # Any other value (the default is "prod") requires the key to be set.
    app_env: str = "prod"

    llm_provider: Literal["groq", "mock"] = "mock"
    groq_api_key: SecretStr | None = None
    groq_model: str = "openai/gpt-oss-120b"
    groq_base_url: str = "https://api.groq.com/openai/v1"
    llm_timeout_seconds: float = Field(default=20.0, gt=0)

    # Shared secret the Spring Boot backend sends in the X-Internal-Api-Key header.
    internal_api_key: SecretStr | None = None

    # Upper bound on LLM calls running at the same time inside this process.
    max_concurrent_llm_calls: int = Field(default=4, ge=1)

    log_level: str = "INFO"

    @property
    def is_dev(self) -> bool:
        return self.app_env.strip().lower() == "dev"


@lru_cache
def get_settings() -> Settings:
    """Return one shared Settings instance (env vars are read only once)."""
    return Settings()
