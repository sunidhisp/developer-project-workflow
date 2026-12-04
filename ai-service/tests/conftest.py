"""Shared test fixtures.

No test ever reaches the network: the Groq provider gets an httpx.AsyncClient
built on httpx.MockTransport, whose handler returns scripted responses.
"""

import json
from collections.abc import Callable

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.providers.groq import GroqProvider

TEST_KEY = "test-internal-key"
GROQ_TEST_KEY = "gsk_test_secret_value"
AUTH = {"X-Internal-Api-Key": TEST_KEY}

VALID_REQUEST = {
    "title": "Login page crashes",
    "description": "The application crashes whenever users try to log in with SSO.",
    "reproduction_steps": "1. Open /login 2. Click 'Sign in with SSO'",
    "environment": "Chrome 131",
    "existing_labels": ["backend", "frontend", "authentication"],
}

VALID_LLM_OUTPUT = {
    "summary": "Intermittent login failure",
    "severity": "HIGH",
    "priority": "HIGH",
    "labels": ["authentication", "backend", "login"],
    "suggestions": ["Check authentication logs", "Inspect session handling"],
    "missing_information": ["Browser version", "Error message"],
}


def make_settings(**overrides) -> Settings:
    """Settings for tests; ignores any .env file on the developer's machine."""
    values = {
        "app_env": "test",
        "llm_provider": "groq",
        "groq_api_key": GROQ_TEST_KEY,
        "internal_api_key": TEST_KEY,
        "groq_base_url": "https://groq.test/openai/v1",
    }
    values.update(overrides)
    return Settings(_env_file=None, **values)


def chat_completion(content: str) -> httpx.Response:
    """A minimal OpenAI-style /chat/completions response."""
    body = {"choices": [{"index": 0, "message": {"role": "assistant", "content": content}}]}
    return httpx.Response(200, json=body)


def llm_json(**overrides) -> httpx.Response:
    """A successful completion whose content is VALID_LLM_OUTPUT (+ overrides)."""
    return chat_completion(json.dumps({**VALID_LLM_OUTPUT, **overrides}))


class FakeGroq:
    """Scripted stand-in for the Groq API.

    Each item in ``script`` is either an httpx.Response to return or an
    exception to raise, consumed one per HTTP call. Sent requests are recorded.
    """

    def __init__(self, *script: httpx.Response | Exception):
        self.script = list(script)
        self.requests: list[httpx.Request] = []

    def handler(self, request: httpx.Request) -> httpx.Response:
        self.requests.append(request)
        if not self.script:
            raise AssertionError("FakeGroq received more calls than scripted")
        item = self.script.pop(0)
        if isinstance(item, Exception):
            raise item
        return item

    def provider(self) -> GroqProvider:
        client = httpx.AsyncClient(
            base_url="https://groq.test/openai/v1",
            transport=httpx.MockTransport(self.handler),
        )
        return GroqProvider(
            api_key=GROQ_TEST_KEY,
            model="openai/gpt-oss-120b",
            base_url="https://groq.test/openai/v1",
            timeout_seconds=5,
            client=client,
        )

    def sent_payload(self, index: int = 0) -> dict:
        return json.loads(self.requests[index].content)


@pytest.fixture
def client_for() -> Callable[..., TestClient]:
    """Factory: client_for(fake_groq=None, **settings_overrides) -> started TestClient."""
    clients: list[TestClient] = []

    def _make(fake: FakeGroq | None = None, **overrides) -> TestClient:
        provider = fake.provider() if fake else None
        app = create_app(settings=make_settings(**overrides), provider=provider)
        client = TestClient(app)
        client.__enter__()  # runs the lifespan (startup)
        clients.append(client)
        return client

    yield _make
    for client in clients:
        client.__exit__(None, None, None)
