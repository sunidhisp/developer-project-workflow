"""Structured (JSON) logging with a per-request id.

Every log line is one JSON object, e.g.::

    {"ts": "...", "level": "INFO", "logger": "app.analyzer", "message": "analysis_finished",
     "request_id": "3f2a...", "provider": "groq", "latency_ms": 812, "outcome": "success"}

Rules for this service: never log issue text (title/description) and never log secrets.
Extra fields are passed as ``logger.info("event", extra={"fields": {...}})``.
"""

import json
import logging
import sys
from contextvars import ContextVar
from datetime import datetime, timezone

# A ContextVar keeps a separate value per request even when requests run
# concurrently on the same event loop.
request_id_var: ContextVar[str] = ContextVar("request_id", default="-")


class JsonFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        entry = {
            "ts": datetime.fromtimestamp(record.created, tz=timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "request_id": request_id_var.get(),
        }
        extra_fields = getattr(record, "fields", None)
        if isinstance(extra_fields, dict):
            entry.update(extra_fields)
        if record.exc_info:
            entry["exception"] = self.formatException(record.exc_info)
        return json.dumps(entry, default=str)


def setup_logging(level: str = "INFO") -> None:
    """Send all logs (ours and uvicorn's) to stdout as JSON."""
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())
    handler.set_name("devflow-json")

    # Replace our handler if setup runs twice, but keep foreign handlers
    # (e.g. pytest's log capture).
    root = logging.getLogger()
    root.handlers = [h for h in root.handlers if h.get_name() != "devflow-json"]
    root.addHandler(handler)
    root.setLevel(level.upper())

    # Uvicorn installs its own plain-text handlers; route them through ours instead.
    for name in ("uvicorn", "uvicorn.error", "uvicorn.access"):
        uvicorn_logger = logging.getLogger(name)
        uvicorn_logger.handlers = []
        uvicorn_logger.propagate = True

    # httpx logs every request URL at INFO; that is noise for us.
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpcore").setLevel(logging.WARNING)
