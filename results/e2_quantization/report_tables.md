# Evaluation Report

- **Generated (UTC):** 2026-12-05T18:02:23.808538+00:00
- **Git commit:** `d04d4a4`
- **Eval set:** `data\eval\eval_set.jsonl` (SHA-256: `735d1f889e9e3b598d4227f892712a958b47d0d1e8334d03bc4afe8aeeeacc9c`)

## Headline Quality Metrics

| System | n | Coverage | Strict Correctness (95% CI) | Soft Recall | Format OK | Cit. Prec | Cit. Rec | Invalid Cit. |
|---|---:|---:|---|---:|---:|---:|---:|---:|
| qwen3-0.6b-4bit (4bit) | 110 | 73.3% | 11.8% [6.4%, 18.2%] | 4.0% | 61.8% | 53.0% | 32.6% | 5.5% |
| qwen3-0.6b-fp16 (fp16) | 110 | 73.3% | 15.4% [9.1%, 22.7%] | 31.8% | 49.1% | 70.1% | 45.6% | 4.5% |
| qwen3-1.7b-4bit (4bit) | 110 | 73.3% | 40.9% [30.9%, 50.0%] | 65.3% | 93.6% | 70.2% | 78.2% | 0.9% |
| qwen3-1.7b-fp16 (fp16) | 110 | 73.3% | 48.2% [39.1%, 57.3%] | 74.6% | 98.2% | 65.8% | 82.5% | 2.7% |
| qwen3-4b-4bit (4bit) | 110 | 73.3% | 61.8% [52.7%, 70.9%] | 79.5% | 99.1% | 76.9% | 84.6% | 3.6% |
| qwen3-4b-fp16 (fp16) | 110 | 73.3% | 68.2% [59.1%, 76.4%] | 81.2% | 100.0% | 80.5% | 84.0% | 1.8% |
| qwen3-8b-4bit (4bit) | 110 | 73.3% | 69.1% [60.9%, 77.3%] | 78.9% | 100.0% | 85.4% | 82.5% | 0.9% |
| qwen3-8b-8bit (8bit) | 110 | 73.3% | 70.0% [60.9%, 79.1%] | 79.0% | 100.0% | 87.3% | 83.2% | 0.9% |
| qwen3-8b-fp16 (fp16) | 110 | 73.3% | 72.7% [64.5%, 80.9%] | 83.5% | 100.0% | 88.0% | 84.6% | 0.0% |
| qwen3-1.7b-8bit (8bit) | 110 | 73.3% | 46.4% [36.4%, 55.5%] | 74.2% | 95.5% | 62.2% | 79.8% | 2.7% |
| qwen3-4b-8bit (8bit) | 110 | 73.3% | 70.9% [61.8%, 79.1%] | 83.0% | 100.0% | 81.0% | 86.7% | 2.7% |

## Abstention & Evidence Sufficiency (§11.4)

| System | Abst. Prec | Abst. Rec | Abst. F1 | False-Answer | Over-Abst. (All) | Over-Abst. (Evid=True) | Over-Abst. (Evid=False) |
|---|---:|---:|---:|---:|---:|---:|---:|
| qwen3-0.6b-4bit (4bit) | 19.1% | 86.7% | 31.3% | 13.3% | 57.9% | 56.5% | 100.0% |
| qwen3-0.6b-fp16 (fp16) | 60.0% | 80.0% | 68.6% | 20.0% | 8.4% | 8.7% | 0.0% |
| qwen3-1.7b-4bit (4bit) | n/a | 0.0% | n/a | 100.0% | 0.0% | 0.0% | 0.0% |
| qwen3-1.7b-fp16 (fp16) | n/a | 0.0% | n/a | 100.0% | 0.0% | 0.0% | 0.0% |
| qwen3-4b-4bit (4bit) | 64.3% | 60.0% | 62.1% | 40.0% | 5.3% | 3.3% | 66.7% |
| qwen3-4b-fp16 (fp16) | 75.0% | 80.0% | 77.4% | 20.0% | 4.2% | 3.3% | 33.3% |
| qwen3-8b-4bit (4bit) | 75.0% | 100.0% | 85.7% | 0.0% | 5.3% | 4.3% | 33.3% |
| qwen3-8b-8bit (8bit) | 71.4% | 100.0% | 83.3% | 0.0% | 6.3% | 4.3% | 66.7% |
| qwen3-8b-fp16 (fp16) | 77.8% | 93.3% | 84.9% | 6.7% | 4.2% | 3.3% | 33.3% |
| qwen3-1.7b-8bit (8bit) | n/a | 0.0% | n/a | 100.0% | 0.0% | 0.0% | 0.0% |
| qwen3-4b-8bit (8bit) | 82.3% | 93.3% | 87.5% | 6.7% | 3.2% | 2.2% | 33.3% |

## Efficiency (§11.5)

| Model | Precision | Hardware | n | Load (s) | Peak VRAM (MB) | p50 (s) | p95 (s) | tok/s | Mean In | Mean Out | Errors |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| qwen3-0.6b-4bit | 4bit | NVIDIA GeForce RTX 3070 | 330 | not measured | 780.99 | 0.56 | 1.01 | 26.24 | 1213.9 | 13.9 | 0 |
| qwen3-0.6b-fp16 | fp16 | NVIDIA GeForce RTX 3070 | 330 | not measured | 1397.41 | 0.77 | 4.08 | 39.15 | 1213.9 | 48.7 | 0 |
| qwen3-1.7b-4bit | 4bit | NVIDIA GeForce RTX 3070 | 330 | not measured | 1617.83 | 1.67 | 4.76 | 26.58 | 1213.9 | 52.7 | 0 |
| qwen3-1.7b-fp16 | fp16 | NVIDIA GeForce RTX 3070 | 330 | not measured | 3592.56 | 1.38 | 4.08 | 36.28 | 1213.9 | 61.0 | 0 |
| qwen3-4b-4bit | 4bit | NVIDIA GeForce RTX 3070 | 330 | not measured | 3004.69 | 2.79 | 7.16 | 19.94 | 1213.9 | 65.1 | 0 |
| qwen3-4b-fp16 | fp16 | NVIDIA RTX PRO 6000 Blackwell Server Edition | 330 | not measured | 8089.95 | not measured | not measured | not measured | 1213.9 | 65.5 | 0 |
| qwen3-8b-4bit | 4bit | NVIDIA GeForce RTX 3070 | 330 | not measured | 6354.80 | 2.39 | 6.99 | 16.66 | 1213.9 | 49.1 | 0 |
| qwen3-8b-8bit | 8bit | NVIDIA RTX PRO 6000 Blackwell Server Edition | 330 | not measured | 9807.67 | not measured | not measured | not measured | 1213.9 | 51.9 | 0 |
| qwen3-8b-fp16 | fp16 | NVIDIA RTX PRO 6000 Blackwell Server Edition | 330 | not measured | 16093.33 | not measured | not measured | not measured | 1213.9 | 53.2 | 0 |
| qwen3-1.7b-8bit | 8bit | NVIDIA GeForce RTX 3070 | 330 | not measured | 2345.94 | 7.48 | 24.21 | 6.59 | 1213.9 | 61.5 | 0 |
| qwen3-4b-8bit | 8bit | NVIDIA GeForce RTX 3070 | 330 | not measured | 4756.21 | 9.36 | 25.00 | 6.08 | 1213.9 | 62.9 | 0 |

## Pairwise Comparisons (Exact McNemar + Holm Correction & Flips, §11.6)

| System A | System B | Diff (B - A) | 95% CI | McNemar p | Holm p | C->W | W->C | Status |
|---|---|---:|---|---:|---:|---:|---:|---|
| qwen3-0.6b-4bit (4bit) | qwen3-0.6b-fp16 (fp16) | +0.0364 | [-0.0091, +0.0909] | 0.2891 | 1.0000 | 2 | 6 | inconclusive |
| qwen3-0.6b-4bit (4bit) | qwen3-1.7b-4bit (4bit) | +0.2909 | [+0.1636, +0.4091] | 0.0000 | 0.0009 | 13 | 45 | significant_ci |
| qwen3-0.6b-4bit (4bit) | qwen3-1.7b-8bit (8bit) | +0.3455 | [+0.2182, +0.4636] | 0.0000 | 0.0001 | 13 | 51 | significant_ci |
| qwen3-0.6b-4bit (4bit) | qwen3-1.7b-fp16 (fp16) | +0.3636 | [+0.2364, +0.4818] | 0.0000 | 0.0000 | 13 | 53 | significant_ci |
| qwen3-0.6b-4bit (4bit) | qwen3-4b-4bit (4bit) | +0.5000 | [+0.3909, +0.6091] | 0.0000 | 0.0000 | 6 | 61 | significant_ci |
| qwen3-0.6b-4bit (4bit) | qwen3-4b-8bit (8bit) | +0.5909 | [+0.5000, +0.6818] | 0.0000 | 0.0000 | 1 | 66 | significant_ci |
| qwen3-0.6b-4bit (4bit) | qwen3-4b-fp16 (fp16) | +0.5636 | [+0.4636, +0.6636] | 0.0000 | 0.0000 | 2 | 64 | significant_ci |
| qwen3-0.6b-4bit (4bit) | qwen3-8b-4bit (4bit) | +0.5727 | [+0.4818, +0.6636] | 0.0000 | 0.0000 | 0 | 63 | significant_ci |
| qwen3-0.6b-4bit (4bit) | qwen3-8b-8bit (8bit) | +0.5818 | [+0.4909, +0.6727] | 0.0000 | 0.0000 | 0 | 64 | significant_ci |
| qwen3-0.6b-4bit (4bit) | qwen3-8b-fp16 (fp16) | +0.6091 | [+0.5182, +0.7091] | 0.0000 | 0.0000 | 1 | 68 | significant_ci |
| qwen3-0.6b-fp16 (fp16) | qwen3-1.7b-4bit (4bit) | +0.2545 | [+0.1273, +0.3727] | 0.0002 | 0.0042 | 13 | 41 | significant_ci |
| qwen3-0.6b-fp16 (fp16) | qwen3-1.7b-8bit (8bit) | +0.3091 | [+0.1816, +0.4364] | 0.0000 | 0.0004 | 13 | 47 | significant_ci |
| qwen3-0.6b-fp16 (fp16) | qwen3-1.7b-fp16 (fp16) | +0.3273 | [+0.2000, +0.4545] | 0.0000 | 0.0001 | 12 | 48 | significant_ci |
| qwen3-0.6b-fp16 (fp16) | qwen3-4b-4bit (4bit) | +0.4636 | [+0.3545, +0.5727] | 0.0000 | 0.0000 | 5 | 56 | significant_ci |
| qwen3-0.6b-fp16 (fp16) | qwen3-4b-8bit (8bit) | +0.5545 | [+0.4545, +0.6545] | 0.0000 | 0.0000 | 1 | 62 | significant_ci |
| qwen3-0.6b-fp16 (fp16) | qwen3-4b-fp16 (fp16) | +0.5273 | [+0.4364, +0.6273] | 0.0000 | 0.0000 | 1 | 59 | significant_ci |
| qwen3-0.6b-fp16 (fp16) | qwen3-8b-4bit (4bit) | +0.5364 | [+0.4455, +0.6273] | 0.0000 | 0.0000 | 0 | 59 | significant_ci |
| qwen3-0.6b-fp16 (fp16) | qwen3-8b-8bit (8bit) | +0.5455 | [+0.4545, +0.6455] | 0.0000 | 0.0000 | 0 | 60 | significant_ci |
| qwen3-0.6b-fp16 (fp16) | qwen3-8b-fp16 (fp16) | +0.5727 | [+0.4727, +0.6727] | 0.0000 | 0.0000 | 1 | 64 | significant_ci |
| qwen3-1.7b-4bit (4bit) | qwen3-1.7b-8bit (8bit) | +0.0545 | [-0.0182, +0.1273] | 0.2101 | 1.0000 | 5 | 11 | inconclusive |
| qwen3-1.7b-4bit (4bit) | qwen3-1.7b-fp16 (fp16) | +0.0727 | [+0.0182, +0.1273] | 0.0386 | 0.6943 | 2 | 10 | significant_ci |
| qwen3-1.7b-4bit (4bit) | qwen3-4b-4bit (4bit) | +0.2091 | [+0.1091, +0.3091] | 0.0001 | 0.0030 | 6 | 29 | significant_ci |
| qwen3-1.7b-4bit (4bit) | qwen3-4b-8bit (8bit) | +0.3000 | [+0.1909, +0.4000] | 0.0000 | 0.0000 | 4 | 37 | significant_ci |
| qwen3-1.7b-4bit (4bit) | qwen3-4b-fp16 (fp16) | +0.2727 | [+0.1725, +0.3727] | 0.0000 | 0.0001 | 6 | 36 | significant_ci |
| qwen3-1.7b-4bit (4bit) | qwen3-8b-4bit (4bit) | +0.2818 | [+0.1727, +0.4000] | 0.0000 | 0.0001 | 6 | 37 | significant_ci |
| qwen3-1.7b-4bit (4bit) | qwen3-8b-8bit (8bit) | +0.2909 | [+0.1909, +0.3909] | 0.0000 | 0.0000 | 5 | 37 | significant_ci |
| qwen3-1.7b-4bit (4bit) | qwen3-8b-fp16 (fp16) | +0.3182 | [+0.2182, +0.4182] | 0.0000 | 0.0000 | 4 | 39 | significant_ci |
| qwen3-1.7b-8bit (8bit) | qwen3-1.7b-fp16 (fp16) | +0.0182 | [-0.0273, +0.0727] | 0.7266 | 1.0000 | 3 | 5 | inconclusive |
| qwen3-1.7b-8bit (8bit) | qwen3-4b-4bit (4bit) | +0.1545 | [+0.0545, +0.2636] | 0.0076 | 0.1603 | 10 | 27 | significant_ci |
| qwen3-1.7b-8bit (8bit) | qwen3-4b-8bit (8bit) | +0.2455 | [+0.1455, +0.3455] | 0.0000 | 0.0001 | 4 | 31 | significant_ci |
| qwen3-1.7b-8bit (8bit) | qwen3-4b-fp16 (fp16) | +0.2182 | [+0.1182, +0.3182] | 0.0001 | 0.0030 | 7 | 31 | significant_ci |
| qwen3-1.7b-8bit (8bit) | qwen3-8b-4bit (4bit) | +0.2273 | [+0.1182, +0.3364] | 0.0001 | 0.0030 | 8 | 33 | significant_ci |
| qwen3-1.7b-8bit (8bit) | qwen3-8b-8bit (8bit) | +0.2364 | [+0.1452, +0.3364] | 0.0000 | 0.0007 | 6 | 32 | significant_ci |
| qwen3-1.7b-8bit (8bit) | qwen3-8b-fp16 (fp16) | +0.2636 | [+0.1727, +0.3636] | 0.0000 | 0.0000 | 4 | 33 | significant_ci |
| qwen3-1.7b-fp16 (fp16) | qwen3-4b-4bit (4bit) | +0.1364 | [+0.0364, +0.2455] | 0.0167 | 0.3335 | 10 | 25 | significant_ci |
| qwen3-1.7b-fp16 (fp16) | qwen3-4b-8bit (8bit) | +0.2273 | [+0.1182, +0.3273] | 0.0000 | 0.0012 | 6 | 31 | significant_ci |
| qwen3-1.7b-fp16 (fp16) | qwen3-4b-fp16 (fp16) | +0.2000 | [+0.0909, +0.3091] | 0.0007 | 0.0150 | 9 | 31 | significant_ci |
| qwen3-1.7b-fp16 (fp16) | qwen3-8b-4bit (4bit) | +0.2091 | [+0.1000, +0.3182] | 0.0004 | 0.0099 | 9 | 32 | significant_ci |
| qwen3-1.7b-fp16 (fp16) | qwen3-8b-8bit (8bit) | +0.2182 | [+0.1182, +0.3182] | 0.0001 | 0.0020 | 6 | 30 | significant_ci |
| qwen3-1.7b-fp16 (fp16) | qwen3-8b-fp16 (fp16) | +0.2455 | [+0.1455, +0.3455] | 0.0000 | 0.0002 | 5 | 32 | significant_ci |
| qwen3-4b-4bit (4bit) | qwen3-4b-8bit (8bit) | +0.0909 | [+0.0091, +0.1727] | 0.0525 | 0.8921 | 6 | 16 | significant_ci |
| qwen3-4b-4bit (4bit) | qwen3-4b-fp16 (fp16) | +0.0636 | [-0.0091, +0.1364] | 0.1435 | 1.0000 | 5 | 12 | inconclusive |
| qwen3-4b-4bit (4bit) | qwen3-8b-4bit (4bit) | +0.0727 | [-0.0182, +0.1636] | 0.1686 | 1.0000 | 9 | 17 | inconclusive |
| qwen3-4b-4bit (4bit) | qwen3-8b-8bit (8bit) | +0.0818 | [+0.0000, +0.1636] | 0.0931 | 1.0000 | 7 | 16 | inconclusive |
| qwen3-4b-4bit (4bit) | qwen3-8b-fp16 (fp16) | +0.1091 | [+0.0182, +0.2000] | 0.0290 | 0.5502 | 7 | 19 | significant_ci |
| qwen3-4b-8bit (8bit) | qwen3-4b-fp16 (fp16) | -0.0273 | [-0.0818, +0.0273] | 0.5078 | 1.0000 | 6 | 3 | inconclusive |
| qwen3-4b-8bit (8bit) | qwen3-8b-4bit (4bit) | -0.0182 | [-0.0909, +0.0455] | 0.7905 | 1.0000 | 8 | 6 | inconclusive |
| qwen3-4b-8bit (8bit) | qwen3-8b-8bit (8bit) | -0.0091 | [-0.0818, +0.0636] | 1.0000 | 1.0000 | 8 | 7 | inconclusive |
| qwen3-4b-8bit (8bit) | qwen3-8b-fp16 (fp16) | +0.0182 | [-0.0455, +0.0909] | 0.7905 | 1.0000 | 6 | 8 | inconclusive |
| qwen3-4b-fp16 (fp16) | qwen3-8b-4bit (4bit) | +0.0091 | [-0.0727, +0.0909] | 1.0000 | 1.0000 | 9 | 10 | inconclusive |
| qwen3-4b-fp16 (fp16) | qwen3-8b-8bit (8bit) | +0.0182 | [-0.0545, +0.0909] | 0.8145 | 1.0000 | 8 | 10 | inconclusive |
| qwen3-4b-fp16 (fp16) | qwen3-8b-fp16 (fp16) | +0.0455 | [-0.0273, +0.1273] | 0.3593 | 1.0000 | 7 | 12 | inconclusive |
| qwen3-8b-4bit (4bit) | qwen3-8b-8bit (8bit) | +0.0091 | [-0.0455, +0.0636] | 1.0000 | 1.0000 | 4 | 5 | inconclusive |
| qwen3-8b-4bit (4bit) | qwen3-8b-fp16 (fp16) | +0.0364 | [-0.0182, +0.0911] | 0.3438 | 1.0000 | 3 | 7 | inconclusive |
| qwen3-8b-8bit (8bit) | qwen3-8b-fp16 (fp16) | +0.0273 | [-0.0182, +0.0727] | 0.4531 | 1.0000 | 2 | 5 | inconclusive |
