# DevFlow AI service

FastAPI microservice that turns a bug report into **suggested** summary, severity, priority,
labels, troubleshooting steps and missing information. It is internal: only the Spring Boot
backend calls it (shared `X-Internal-Api-Key`), it never touches the database, and it has no
tools, so the model can only *suggest* values that a project manager approves.

## Run

```bash
pip install -r requirements-dev.txt
cp .env.example .env            # LLM_PROVIDER=mock works offline
uvicorn app.main:app --reload --port 8000
pytest                          # 75 tests, LLM HTTP calls mocked with respx
```

Set `LLM_PROVIDER=groq` and `GROQ_API_KEY=...` to use a real model.

## Evaluation

```bash
python -m eval.run_eval --provider mock      # offline baseline
LLM_PROVIDER=groq GROQ_API_KEY=... python -m eval.run_eval
```

30 hand-labelled bug reports in `eval/dataset.jsonl` (3 contain prompt-injection text).
Results land in `eval/RESULTS.md` / `eval/results.json`: severity and priority accuracy,
label precision/recall/F1, injection-flag rate and latency.

## Safety layers

1. Issue text wrapped in delimited tags and described to the model as untrusted data (`prompts.py`).
2. Output validated against strict enums and length limits; unknown fields dropped (`schemas.py`).
3. Malformed output → one retry → 502. Timeout → 504. Provider down → 503. The backend falls back to manual entry.
4. Injection heuristic sets `injection_suspected` and logs a hash, never the text (`security.py`).
5. Concurrency cap on LLM calls; per-user rate limit lives in the backend.
