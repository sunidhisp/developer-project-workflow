"""FastAPI app: GET /health and POST /analyze (internal, called only by the backend).

Run locally:  uvicorn app.main:app --reload
"""

import logging
import re
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, HTTPException, Request

from app.analyzer import IssueAnalyzer
from app.config import Settings, get_settings
from app.logging_config import request_id_var, setup_logging
from app.providers import build_provider
from app.providers.base import LLMProvider, ProviderError, ProviderNotConfigured
from app.schemas import AnalyzeRequest, AnalyzeResponse, HealthResponse
from app.security import require_internal_key

logger = logging.getLogger(__name__)

# Accept a caller-supplied request id only if it looks harmless (no log injection).
SAFE_REQUEST_ID = re.compile(r"^[A-Za-z0-9._-]{1,64}$")


def create_app(settings: Settings | None = None, provider: LLMProvider | None = None) -> FastAPI:
    """Build the app. Tests pass their own settings and a provider with mocked HTTP."""
    settings = settings or get_settings()
    setup_logging(settings.log_level)

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        # --- startup ---
        if not settings.internal_api_key or not settings.internal_api_key.get_secret_value():
            if settings.is_dev:
                logger.warning("internal_api_key_missing: /analyze is UNPROTECTED (APP_ENV=dev)")
            else:
                logger.warning("internal_api_key_missing: /analyze will answer 503 until it is set")

        active_provider = provider
        if active_provider is None:
            try:
                active_provider = build_provider(settings)
            except ProviderNotConfigured as exc:
                logger.error("provider_not_configured", extra={"fields": {"reason": exc.public_message}})

        app.state.analyzer = (
            IssueAnalyzer(active_provider, settings.max_concurrent_llm_calls)
            if active_provider else None
        )
        logger.info("startup", extra={"fields": {"provider": settings.llm_provider,
                                                 "app_env": settings.app_env}})
        yield
        # --- shutdown ---
        if active_provider is not None:
            await active_provider.aclose()

    app = FastAPI(title="DevFlow AI service", version="1.0.0", lifespan=lifespan)
    app.state.settings = settings
    app.state.analyzer = None

    @app.middleware("http")
    async def request_context(request: Request, call_next):
        """Attach a request id to every log line and log one line per request."""
        incoming = request.headers.get("x-request-id", "")
        request_id = incoming if SAFE_REQUEST_ID.match(incoming) else uuid.uuid4().hex
        token = request_id_var.set(request_id)
        started = time.perf_counter()
        try:
            response = await call_next(request)
            response.headers["X-Request-ID"] = request_id
            logger.info("request_finished", extra={"fields": {
                "method": request.method,
                "path": request.url.path,
                "status": response.status_code,
                "latency_ms": round((time.perf_counter() - started) * 1000),
            }})
            return response
        finally:
            request_id_var.reset(token)

    @app.get("/health", response_model=HealthResponse)
    async def health() -> HealthResponse:
        return HealthResponse(status="ok", provider=settings.llm_provider)

    @app.post(
        "/analyze",
        response_model=AnalyzeResponse,
        dependencies=[Depends(require_internal_key)],
    )
    async def analyze(body: AnalyzeRequest, request: Request) -> AnalyzeResponse:
        analyzer: IssueAnalyzer | None = request.app.state.analyzer
        if analyzer is None:
            raise HTTPException(status_code=503, detail=ProviderNotConfigured.public_message)
        try:
            return await analyzer.analyze(body)
        except ProviderError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.public_message) from None

    return app


app = create_app()
