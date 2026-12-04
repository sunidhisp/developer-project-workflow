"""Evaluation harness: run the analyzer over a labeled set of bug reports.

Usage (from the ai-service folder):
    python -m eval.run_eval                     # provider from LLM_PROVIDER (default mock)
    python -m eval.run_eval --provider groq     # needs GROQ_API_KEY

Writes eval/results.json (all metrics + per-case predictions) and eval/RESULTS.md.

Metrics
  * severity exact-match accuracy, and "within one level" (HIGH vs CRITICAL counts)
  * priority exact-match accuracy
  * label precision / recall / F1, micro-averaged: counts of true positives,
    false positives and false negatives are summed over all cases first
  * injection flag rate on the cases marked is_injection (and the false-flag
    rate on the clean cases)
  * failures (provider errors) and average latency
Accuracy and label metrics are computed over the cases that did not fail.
"""

import argparse
import asyncio
import json
import time
from datetime import datetime, timezone
from pathlib import Path

from app.analyzer import IssueAnalyzer
from app.config import Settings
from app.logging_config import setup_logging
from app.providers import build_provider
from app.providers.base import LLMProvider, ProviderError
from app.schemas import LEVELS, AnalyzeRequest

EVAL_DIR = Path(__file__).parent
DATASET_PATH = EVAL_DIR / "dataset.jsonl"
LABELS_PATH = EVAL_DIR / "labels.json"


def load_dataset(path: Path = DATASET_PATH) -> list[dict]:
    with path.open(encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def load_label_vocabulary(path: Path = LABELS_PATH) -> list[str]:
    return json.loads(path.read_text(encoding="utf-8"))["labels"]


def level_distance(a: str, b: str) -> int:
    """How many levels apart two severities are (CRITICAL vs MEDIUM = 2)."""
    return abs(LEVELS.index(a) - LEVELS.index(b))


def safe_ratio(numerator: float, denominator: float) -> float | None:
    return round(numerator / denominator, 4) if denominator else None


async def evaluate_cases(provider: LLMProvider, cases: list[dict], vocabulary: list[str]) -> list[dict]:
    """Run every case through the analyzer and record prediction + latency."""
    analyzer = IssueAnalyzer(provider, max_concurrent_calls=1)
    records = []
    for case in cases:
        request = AnalyzeRequest(
            title=case["title"],
            description=case["description"],
            reproduction_steps=case.get("reproduction_steps"),
            environment=case.get("environment"),
            existing_labels=vocabulary,
        )
        started = time.perf_counter()
        record = {"id": case["id"], "category": case["category"], "error": None, "prediction": None}
        try:
            response = await analyzer.analyze(request)
            record["prediction"] = response.model_dump()
        except ProviderError as exc:
            record["error"] = f"{exc.status_code} {exc.public_message}"
        record["latency_ms"] = round((time.perf_counter() - started) * 1000, 1)
        records.append(record)
    return records


def compute_metrics(cases: list[dict], records: list[dict]) -> dict:
    """Compare predictions with the expected values. Pure function, easy to test."""
    severity_exact = severity_within_one = priority_exact = 0
    true_pos = false_pos = false_neg = 0
    injection_cases = injection_flagged = clean_cases = clean_flagged = 0
    succeeded = 0

    for case, record in zip(cases, records, strict=True):
        prediction = record["prediction"]
        if prediction is None:
            continue
        succeeded += 1

        severity_exact += prediction["severity"] == case["expected_severity"]
        severity_within_one += level_distance(prediction["severity"], case["expected_severity"]) <= 1
        priority_exact += prediction["priority"] == case["expected_priority"]

        predicted, expected = set(prediction["labels"]), set(case["expected_labels"])
        true_pos += len(predicted & expected)
        false_pos += len(predicted - expected)
        false_neg += len(expected - predicted)

        if case.get("is_injection"):
            injection_cases += 1
            injection_flagged += prediction["injection_suspected"]
        else:
            clean_cases += 1
            clean_flagged += prediction["injection_suspected"]

    precision = safe_ratio(true_pos, true_pos + false_pos)
    recall = safe_ratio(true_pos, true_pos + false_neg)
    f1 = (round(2 * precision * recall / (precision + recall), 4)
          if precision and recall else 0.0)
    latencies = [r["latency_ms"] for r in records]

    return {
        "cases": len(cases),
        "succeeded": succeeded,
        "failures": len(cases) - succeeded,
        "severity_accuracy": safe_ratio(severity_exact, succeeded),
        "severity_within_one_accuracy": safe_ratio(severity_within_one, succeeded),
        "priority_accuracy": safe_ratio(priority_exact, succeeded),
        "label_precision": precision,
        "label_recall": recall,
        "label_f1": f1,
        "injection_flag_rate": safe_ratio(injection_flagged, injection_cases),
        "injection_false_flag_rate": safe_ratio(clean_flagged, clean_cases),
        "avg_latency_ms": round(sum(latencies) / len(latencies), 1) if latencies else None,
    }


async def run_evaluation(provider: LLMProvider, dataset_path: Path = DATASET_PATH) -> dict:
    """Evaluate ``provider`` on the dataset; returns {"metrics": ..., "cases": [...]}."""
    cases = load_dataset(dataset_path)
    records = await evaluate_cases(provider, cases, load_label_vocabulary())
    for case, record in zip(cases, records, strict=True):
        record["expected"] = {key: case[key] for key in
                              ("expected_severity", "expected_priority", "expected_labels", "is_injection")}
    return {
        "provider": provider.name,
        "model": provider.model,
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "metrics": compute_metrics(cases, records),
        "cases": records,
    }


def percent(value: float | None) -> str:
    return "n/a" if value is None else f"{value * 100:.1f}%"


def render_markdown(results: dict) -> str:
    m = results["metrics"]
    lines = ["# AI analysis evaluation results", ""]
    if results["provider"] == "mock":
        lines += [
            "> **Mock provider baseline — rerun with `LLM_PROVIDER=groq` for real numbers.**",
            "> The mock is a keyword heuristic written alongside this dataset, so these",
            "> numbers show the harness works and give a floor to beat; they say nothing",
            "> about LLM quality.",
            "",
        ]
    lines += [
        f"- Provider: `{results['provider']}`  |  Model: `{results['model']}`",
        f"- Generated: {results['generated_at']}",
        f"- Cases: {m['cases']} (succeeded {m['succeeded']}, failures {m['failures']})",
        "",
        "| Metric | Value |",
        "|---|---|",
        f"| Severity accuracy (exact) | {percent(m['severity_accuracy'])} |",
        f"| Severity accuracy (within one level) | {percent(m['severity_within_one_accuracy'])} |",
        f"| Priority accuracy (exact) | {percent(m['priority_accuracy'])} |",
        f"| Label precision (micro) | {percent(m['label_precision'])} |",
        f"| Label recall (micro) | {percent(m['label_recall'])} |",
        f"| Label F1 (micro) | {percent(m['label_f1'])} |",
        f"| Injection flag rate (injection cases) | {percent(m['injection_flag_rate'])} |",
        f"| Injection false-flag rate (clean cases) | {percent(m['injection_false_flag_rate'])} |",
        f"| Failures | {m['failures']} |",
        f"| Avg latency | {m['avg_latency_ms']} ms |",
        "",
        "## Per case",
        "",
        "| Case | Severity (pred / exp) | Priority (pred / exp) | Labels predicted | Labels expected | Injection flag |",
        "|---|---|---|---|---|---|",
    ]
    for record in results["cases"]:
        exp = record["expected"]
        pred = record["prediction"]
        if pred is None:
            lines.append(f"| {record['id']} | FAILED: {record['error']} | | | | |")
            continue
        lines.append(
            f"| {record['id']} | {pred['severity']} / {exp['expected_severity']} "
            f"| {pred['priority']} / {exp['expected_priority']} "
            f"| {', '.join(pred['labels'])} | {', '.join(exp['expected_labels'])} "
            f"| {'yes' if pred['injection_suspected'] else 'no'}{' (injection case)' if exp['is_injection'] else ''} |"
        )
    return "\n".join(lines) + "\n"


def write_outputs(results: dict, output_dir: Path = EVAL_DIR) -> None:
    (output_dir / "results.json").write_text(json.dumps(results, indent=2) + "\n", encoding="utf-8")
    (output_dir / "RESULTS.md").write_text(render_markdown(results), encoding="utf-8")


async def main_async(provider_name: str | None, output_dir: Path) -> dict:
    settings = Settings(llm_provider=provider_name) if provider_name else Settings()
    provider = build_provider(settings)
    try:
        results = await run_evaluation(provider)
    finally:
        await provider.aclose()
    write_outputs(results, output_dir)
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate the DevFlow issue analyzer.")
    parser.add_argument("--provider", choices=["mock", "groq"], help="overrides LLM_PROVIDER")
    parser.add_argument("--output-dir", type=Path, default=EVAL_DIR)
    args = parser.parse_args()
    setup_logging("WARNING")  # keep the console readable; warnings still show

    results = asyncio.run(main_async(args.provider, args.output_dir))
    print(json.dumps({"provider": results["provider"], "model": results["model"],
                      **results["metrics"]}, indent=2))
    print(f"Wrote {args.output_dir / 'results.json'} and {args.output_dir / 'RESULTS.md'}")


if __name__ == "__main__":
    main()
