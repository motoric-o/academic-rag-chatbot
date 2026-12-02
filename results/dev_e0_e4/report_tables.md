# Evaluation Report

- **Generated (UTC):** 2026-12-02T09:26:06.823180+00:00
- **Git commit:** `44dc932`
- **Eval set:** `data\eval\eval_set.jsonl` (SHA-256: `81afb9c526100794ebcfe472800a53629109fabdcbe0a714c194ddd96f08c19f`)

## Headline Quality Metrics

| System | n | Coverage | Strict Correctness (95% CI) | Soft Recall | Format OK | Cit. Prec | Cit. Rec | Invalid Cit. |
|---|---:|---:|---|---:|---:|---:|---:|---:|
| qwen3-0.6b-4bit (4bit) | 32 | 80.0% | 0.0% [0.0%, 0.0%] | 3.1% | 0.0% | n/a | 0.0% | 0.0% |
| qwen3-8b-4bit (4bit) | 32 | 80.0% | 0.0% [0.0%, 0.0%] | 7.4% | 0.0% | n/a | 0.0% | 0.0% |
| qwen3-0.6b-4bit (4bit) | 32 | 80.0% | 0.0% [0.0%, 0.0%] | 5.9% | 21.9% | 84.2% | 56.2% | 6.2% |
| qwen3-8b-4bit (4bit) | 32 | 80.0% | 56.2% [40.6%, 75.0%] | 68.1% | 96.9% | 90.0% | 85.9% | 0.0% |
| qwen3-0.6b-4bit (4bit) | 32 | 80.0% | 0.0% [0.0%, 0.0%] | 1.0% | 53.1% | 65.4% | 39.1% | 3.1% |
| qwen3-8b-4bit (4bit) | 32 | 80.0% | 56.2% [37.5%, 71.9%] | 71.2% | 100.0% | 87.5% | 93.8% | 0.0% |

## Abstention & Evidence Sufficiency (§11.4)

| System | Abst. Prec | Abst. Rec | Abst. F1 | False-Answer | Over-Abst. (All) | Over-Abst. (Evid=True) | Over-Abst. (Evid=False) |
|---|---:|---:|---:|---:|---:|---:|---:|
| qwen3-0.6b-4bit (4bit) | n/a | n/a | n/a | n/a | 0.0% | 0.0% | 0.0% |
| qwen3-8b-4bit (4bit) | n/a | n/a | n/a | n/a | 0.0% | 0.0% | 0.0% |
| qwen3-0.6b-4bit (4bit) | 0.0% | n/a | n/a | n/a | 21.9% | 22.6% | 0.0% |
| qwen3-8b-4bit (4bit) | 0.0% | n/a | n/a | n/a | 3.1% | 3.2% | 0.0% |
| qwen3-0.6b-4bit (4bit) | 0.0% | n/a | n/a | n/a | 53.1% | 54.8% | 0.0% |
| qwen3-8b-4bit (4bit) | n/a | n/a | n/a | n/a | 0.0% | 0.0% | 0.0% |

## Efficiency (§11.5)

| Model | Precision | Hardware | n | Load (s) | Peak VRAM (MB) | p50 (s) | p95 (s) | tok/s | Mean In | Mean Out | Errors |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| qwen3-0.6b-4bit | 4bit | NVIDIA GeForce RTX 3070 | 96 | not measured | 539.06 | 1.33 | 2.76 | 28.07 | 57.8 | 40.1 | 0 |
| qwen3-8b-4bit | 4bit | NVIDIA GeForce RTX 3070 | 96 | not measured | 5852.92 | 3.80 | 8.86 | 21.22 | 57.8 | 90.8 | 0 |
| qwen3-0.6b-4bit | 4bit | NVIDIA GeForce RTX 3070 | 96 | not measured | 732.38 | 0.24 | 1.53 | 26.67 | 431.9 | 14.1 | 0 |
| qwen3-8b-4bit | 4bit | NVIDIA GeForce RTX 3070 | 96 | not measured | 6268.81 | 2.36 | 9.89 | 19.48 | 431.9 | 56.6 | 0 |
| qwen3-0.6b-4bit | 4bit | NVIDIA GeForce RTX 3070 | 96 | not measured | 720.31 | 0.52 | 3.19 | 26.17 | 1103.9 | 15.8 | 0 |
| qwen3-8b-4bit | 4bit | NVIDIA GeForce RTX 3070 | 96 | not measured | 6248.24 | 2.71 | 7.50 | 17.53 | 1103.9 | 58.2 | 0 |

## Pairwise Comparisons (Exact McNemar + Holm Correction & Flips, §11.6)

| System A | System B | Diff (B - A) | 95% CI | McNemar p | Holm p | C->W | W->C | Status |
|---|---|---:|---|---:|---:|---:|---:|---|
| qwen3-0.6b-4bit (4bit) | qwen3-8b-4bit (4bit) | +0.5625 | [+0.4062, +0.7188] | 0.0000 | 0.0000 | 0 | 18 | significant_ci |
