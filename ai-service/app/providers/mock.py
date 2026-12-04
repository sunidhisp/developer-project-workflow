"""Mock provider: a deterministic keyword heuristic, no network.

Used for local development, CI, demos without an API key, and as the baseline
in the evaluation harness. Same input -> same output, always.

How it works:
  1. severity: the first rule (most severe first) whose keywords appear wins;
     otherwise MEDIUM.
  2. priority: severity, moved one level up if many users / production are
     affected, one level down if there is a workaround or it is rare.
  3. labels: keyword groups map to labels; existing project labels that are
     mentioned in the text are added too.
  4. missing_information: what a triager would ask for that is not present.
"""

import re

from app.providers.base import LLMProvider
from app.schemas import LEVELS, AnalysisResult, AnalyzeRequest, normalize_label

# Most severe first. Phrases are matched as whole words/phrases (see _contains).
SEVERITY_RULES: list[tuple[str, list[str]]] = [
    ("CRITICAL", [
        "data loss", "lost data", "lost all", "deleted", "wiped", "corrupted",
        "charged twice", "double charge", "outage", "site is down", "production down",
        "sql injection", "xss", "idor", "credentials", "leaked", "exposed", "other users",
        "crashes on launch", "crash on launch", "crashes on startup",
    ]),
    ("HIGH", [
        "crash", "crashes", "crashed", "not responding", "freezes", "security",
        "vulnerability", "unauthorized", "cannot log in", "can't log in", "unable to log in",
        "500", "internal server error", "memory leak", "oom", "deadlock", "blocked",
        "not invalidated", "processed twice",
    ]),
    ("LOW", [
        "typo", "spelling", "misspelled", "cosmetic", "misaligned", "alignment",
        "overlaps", "tooltip", "padding", "font", "pixel", "pixels", "color", "colour",
    ]),
]

RAISE_PRIORITY = ["all users", "every user", "everyone", "production", "customers", "revenue"]
LOWER_PRIORITY = ["workaround", "occasionally", "rarely", "sometimes", "edge case", "only on"]

# label -> keywords that suggest it
LABEL_KEYWORDS: dict[str, list[str]] = {
    "authentication": ["login", "log in", "logout", "password", "session", "token", "sso", "oauth", "2fa"],
    "security": ["security", "xss", "csrf", "sql injection", "vulnerability", "idor",
                 "unauthorized", "credentials", "exposed", "leaked", "other users"],
    "database": ["database", "sql", "query", "queries", "postgres", "mysql", "migration",
                 "deadlock", "index", "table", "tables"],
    "performance": ["slow", "seconds", "latency", "memory leak", "cpu", "performance", "oom", "n+1"],
    "mobile": ["android", "ios", "iphone", "ipad", "tablet", "mobile app"],
    "ui": ["button", "layout", "modal", "dropdown", "css", "misaligned", "alignment", "font",
           "color", "colour", "dark mode", "tooltip", "typo", "overlaps", "logo"],
    "crash": ["crash", "crashes", "crashed", "not responding", "segfault"],
    "data-loss": ["data loss", "lost data", "deleted", "wiped", "corrupted"],
    "payments": ["payment", "checkout", "charged", "invoice", "invoices", "refund", "stripe", "billing"],
    "api": ["api", "endpoint", "status code", "json", "rest", "webhook", "http"],
    "notifications": ["email", "emails", "notification", "notifications", "push"],
    "accessibility": ["screen reader", "keyboard", "aria", "contrast", "accessibility"],
    "search": ["search"],
    "infrastructure": ["docker", "kubernetes", "pod", "pods", "deploy", "disk", "nginx", "server ran out"],
    "frontend": ["browser", "chrome", "firefox", "safari", "edge", "react", "javascript", "page"],
    "backend": ["server", "backend", "service", "500", "stack trace", "exception", "spring"],
}

SUGGESTIONS: dict[str, str] = {
    "authentication": "Check authentication service logs for the failing logins",
    "security": "Treat as a security incident: restrict access and review audit logs",
    "database": "Inspect the slow or failing queries and their execution plans",
    "performance": "Profile the affected request and compare with a baseline",
    "mobile": "Reproduce on the reported device and OS version",
    "ui": "Compare the screen against the design spec in the affected browsers",
    "crash": "Collect the crash log or stack trace from the affected clients",
    "data-loss": "Stop the destructive operation and check backups before investigating",
    "payments": "Reconcile affected transactions with the payment provider",
    "api": "Replay the failing API request and check the response status and body",
    "notifications": "Check the notification delivery logs and provider status",
    "accessibility": "Test the flow with a screen reader and keyboard only",
    "search": "Check the search query and index for the reported input",
    "infrastructure": "Check resource usage and recent deployments on the affected hosts",
}
DEFAULT_SUGGESTION = "Reproduce the issue in a staging environment"

STEPS_HINTS = ["steps", "step 1", "1.", "1)", "to reproduce", "repro"]
ENVIRONMENT_HINTS = ["chrome", "firefox", "safari", "edge", "android", "ios", "windows", "macos",
                     "linux", "version", "v1", "v2", "v3", "v4", "browser", "staging", "production"]
ERROR_HINTS = ["error", "exception", "stack trace", "status code", "http 4", "http 5", "500",
               "404", "log", "logs", "message"]


def _contains(text: str, phrase: str) -> bool:
    """True if ``phrase`` appears in ``text`` as a whole word/phrase."""
    return re.search(rf"(?<![a-z0-9]){re.escape(phrase)}(?![a-z0-9])", text) is not None


def _count_hits(text: str, phrases: list[str]) -> int:
    return sum(1 for phrase in phrases if _contains(text, phrase))


class MockProvider(LLMProvider):
    name = "mock"
    model = "mock-heuristic-v1"

    async def analyze(self, request: AnalyzeRequest) -> AnalysisResult:
        parts = [request.title, request.description, request.reproduction_steps or "",
                 request.environment or ""]
        text = " ".join(parts).lower()

        severity = self._severity(text)
        labels = self._labels(text, request.existing_labels)
        return AnalysisResult(
            summary=request.title,
            severity=severity,
            priority=self._priority(text, severity),
            labels=labels,
            suggestions=[SUGGESTIONS[label] for label in labels if label in SUGGESTIONS]
            or [DEFAULT_SUGGESTION],
            missing_information=self._missing_information(request, text),
        )

    @staticmethod
    def _severity(text: str) -> str:
        for level, keywords in SEVERITY_RULES:
            if _count_hits(text, keywords) > 0:
                return level
        return "MEDIUM"

    @staticmethod
    def _priority(text: str, severity: str) -> str:
        index = LEVELS.index(severity)  # 0 = CRITICAL ... 3 = LOW
        if _count_hits(text, RAISE_PRIORITY) > 0:
            index -= 1
        if _count_hits(text, LOWER_PRIORITY) > 0:
            index += 1
        index = max(0, min(index, len(LEVELS) - 1))
        return LEVELS[index]

    @staticmethod
    def _labels(text: str, existing_labels: list[str]) -> list[str]:
        scores: dict[str, int] = {}
        for label, keywords in LABEL_KEYWORDS.items():
            hits = _count_hits(text, keywords)
            if hits:
                scores[label] = hits

        # Existing project labels mentioned in the text ("backend", "data-loss"
        # or "data loss") get a bonus point, or are added if not yet present.
        for raw in existing_labels:
            label = normalize_label(raw)
            if label and (_contains(text, label) or _contains(text, label.replace("-", " "))):
                scores[label] = scores.get(label, 0) + 1

        # Highest score first; ties broken alphabetically so output is stable.
        ranked = sorted(scores, key=lambda label: (-scores[label], label))
        return ranked[:5]

    @staticmethod
    def _missing_information(request: AnalyzeRequest, text: str) -> list[str]:
        missing = []
        if not request.reproduction_steps and _count_hits(text, STEPS_HINTS) == 0:
            missing.append("Steps to reproduce")
        if not request.environment and _count_hits(text, ENVIRONMENT_HINTS) == 0:
            missing.append("Environment details (browser/device, OS, app version)")
        if _count_hits(text, ERROR_HINTS) == 0:
            missing.append("Exact error message, logs or screenshot")
        if not _contains(text, "expected"):
            missing.append("Expected vs. actual behavior")
        return missing
