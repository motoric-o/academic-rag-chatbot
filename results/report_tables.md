# Evaluation Report

- **Generated (UTC):** 2026-12-13T05:26:59.030463+00:00
- **Git commit:** `f2340a6`
- **Eval set:** `data\eval\eval_set.jsonl` (SHA-256: `735d1f889e9e3b598d4227f892712a958b47d0d1e8334d03bc4afe8aeeeacc9c`)

- **Split:** test (110 questions)

## Headline Quality Metrics

Each estimate and 95% CI uses questions as the resampling unit. Eligible repeats are averaged within each question. Coverage counts questions with at least one successful response. Citation and abstention metrics use returned responses.

| System | n | Coverage | Strict Correctness | Soft Recall | Format OK | Cit. Prec | Cit. Rec | Invalid Cit. |
|---|---:|---:|---|---:|---:|---:|---:|---:|
| openai/gpt-oss-120b (MXFP4) | 110 | 100.0% | 65.5% [57.0%, 73.6%] | 75.3% [68.4%, 82.2%] | 97.9% [95.2%, 99.7%] | 92.7% [87.4%, 97.0%] | 75.8% [68.1%, 83.5%] | 0.0% [0.0%, 0.0%] |
| openai/gpt-oss-20b (MXFP4) | 110 | 100.0% | 62.1% [53.0%, 70.9%] | 73.0% [65.7%, 80.6%] | 91.8% [86.7%, 96.4%] | 86.8% [80.3%, 92.2%] | 76.3% [68.4%, 83.8%] | 2.7% [0.0%, 5.5%] |
| qwen/qwen3.8-27b (4-bit) | 110 | 100.0% | 80.6% [73.3%, 87.9%] | 87.6% [82.1%, 92.7%] | 97.0% [93.6%, 99.7%] | 91.2% [86.8%, 95.4%] | 86.3% [79.8%, 92.1%] | 0.0% [0.0%, 0.0%] |
| qwen3-0.6b-4bit (4bit) | 110 | 100.0% | 11.8% [6.4%, 18.2%] | 4.0% [1.4%, 7.7%] | 61.8% [52.7%, 70.9%] | 53.0% [43.5%, 62.9%] | 32.6% [23.2%, 42.1%] | 5.5% [1.8%, 10.0%] |
| qwen3-0.6b-fp16 (fp16) | 110 | 100.0% | 15.4% [9.1%, 22.7%] | 31.8% [24.4%, 40.2%] | 49.1% [40.0%, 58.2%] | 70.1% [60.9%, 79.2%] | 45.6% [36.7%, 55.1%] | 4.5% [0.9%, 9.1%] |
| qwen3-1.7b-4bit (4bit) | 110 | 100.0% | 40.9% [30.9%, 50.0%] | 65.3% [57.6%, 72.8%] | 93.6% [89.1%, 98.2%] | 70.2% [62.5%, 77.3%] | 78.2% [70.9%, 84.7%] | 0.9% [0.0%, 2.7%] |
| qwen3-1.7b-fp16 (fp16) | 110 | 100.0% | 48.2% [39.1%, 57.3%] | 74.6% [67.7%, 81.2%] | 98.2% [95.5%, 100.0%] | 65.8% [58.6%, 73.1%] | 82.5% [75.4%, 88.9%] | 2.7% [0.0%, 6.4%] |
| qwen3-4b-4bit (4bit) | 110 | 100.0% | 61.8% [52.7%, 70.9%] | 79.5% [73.1%, 85.8%] | 99.1% [97.3%, 100.0%] | 76.9% [70.0%, 83.2%] | 84.6% [78.1%, 90.5%] | 3.6% [0.9%, 7.3%] |
| qwen3-4b-fp16 (fp16) | 110 | 100.0% | 68.2% [59.1%, 76.4%] | 81.2% [74.7%, 87.3%] | 100.0% [100.0%, 100.0%] | 80.5% [73.7%, 86.7%] | 84.0% [77.5%, 90.0%] | 1.8% [0.0%, 4.5%] |
| qwen3-8b-4bit (4bit) | 110 | 100.0% | 69.1% [60.9%, 77.3%] | 78.9% [72.6%, 85.4%] | 100.0% [100.0%, 100.0%] | 85.4% [79.4%, 90.7%] | 82.5% [75.6%, 88.9%] | 0.9% [0.0%, 2.7%] |
| qwen3-8b-8bit (8bit) | 110 | 100.0% | 70.0% [60.9%, 79.1%] | 79.0% [72.2%, 85.6%] | 100.0% [100.0%, 100.0%] | 87.3% [81.7%, 92.3%] | 83.2% [76.3%, 89.5%] | 0.9% [0.0%, 2.7%] |
| qwen3-8b-fp16 (fp16) | 110 | 100.0% | 72.7% [64.5%, 80.9%] | 83.5% [77.8%, 89.1%] | 100.0% [100.0%, 100.0%] | 88.0% [82.6%, 92.8%] | 84.6% [78.1%, 90.3%] | 0.0% [0.0%, 0.0%] |
| qwen3-1.7b-8bit (8bit) | 110 | 100.0% | 46.4% [36.4%, 55.5%] | 74.2% [67.6%, 81.0%] | 95.5% [90.9%, 99.1%] | 62.2% [54.6%, 69.9%] | 79.8% [72.6%, 86.8%] | 2.7% [0.0%, 6.4%] |
| qwen3-4b-8bit (8bit) | 110 | 100.0% | 70.9% [61.8%, 79.1%] | 83.0% [77.0%, 88.7%] | 100.0% [100.0%, 100.0%] | 81.0% [75.3%, 86.6%] | 86.7% [81.0%, 92.1%] | 2.7% [0.0%, 6.4%] |

## Abstention & Evidence Sufficiency (§11.4)

| System | Abst. Prec | Abst. Rec | Abst. F1 | False-Answer | Over-Abst. (All) | Over-Abst. (Evid=True) | Over-Abst. (Evid=False) |
|---|---:|---:|---:|---:|---:|---:|---:|
| openai/gpt-oss-120b (MXFP4) | 54.9% | 100.0% [100.0%, 100.0%] | 70.9% | 0.0% [0.0%, 0.0%] | 13.0% [6.7%, 19.3%] | 10.9% | 77.8% |
| openai/gpt-oss-20b (MXFP4) | 66.7% | 84.4% [64.4%, 100.0%] | 74.5% | 15.6% [0.0%, 35.6%] | 6.7% [2.5%, 11.9%] | 4.7% | 66.7% |
| qwen/qwen3.8-27b (4-bit) | 75.0% | 100.0% [100.0%, 100.0%] | 85.7% | 0.0% [0.0%, 0.0%] | 5.3% [1.1%, 10.5%] | 3.3% | 66.7% |
| qwen3-0.6b-4bit (4bit) | 19.1% | 86.7% [66.7%, 100.0%] | 31.3% | 13.3% [0.0%, 33.3%] | 57.9% [48.4%, 68.4%] | 56.5% | 100.0% |
| qwen3-0.6b-fp16 (fp16) | 60.0% | 80.0% [60.0%, 93.5%] | 68.6% | 20.0% [6.5%, 40.0%] | 8.4% [3.2%, 14.7%] | 8.7% | 0.0% |
| qwen3-1.7b-4bit (4bit) | n/a | 0.0% [0.0%, 0.0%] | n/a | 100.0% [100.0%, 100.0%] | 0.0% [0.0%, 0.0%] | 0.0% | 0.0% |
| qwen3-1.7b-fp16 (fp16) | n/a | 0.0% [0.0%, 0.0%] | n/a | 100.0% [100.0%, 100.0%] | 0.0% [0.0%, 0.0%] | 0.0% | 0.0% |
| qwen3-4b-4bit (4bit) | 64.3% | 60.0% [33.3%, 86.7%] | 62.1% | 40.0% [13.3%, 66.7%] | 5.3% [1.1%, 10.5%] | 3.3% | 66.7% |
| qwen3-4b-fp16 (fp16) | 75.0% | 80.0% [60.0%, 100.0%] | 77.4% | 20.0% [0.0%, 40.0%] | 4.2% [1.1%, 8.4%] | 3.3% | 33.3% |
| qwen3-8b-4bit (4bit) | 75.0% | 100.0% [100.0%, 100.0%] | 85.7% | 0.0% [0.0%, 0.0%] | 5.3% [1.1%, 10.5%] | 4.3% | 33.3% |
| qwen3-8b-8bit (8bit) | 71.4% | 100.0% [100.0%, 100.0%] | 83.3% | 0.0% [0.0%, 0.0%] | 6.3% [2.1%, 11.6%] | 4.3% | 66.7% |
| qwen3-8b-fp16 (fp16) | 77.8% | 93.3% [80.0%, 100.0%] | 84.9% | 6.7% [0.0%, 20.0%] | 4.2% [1.1%, 8.4%] | 3.3% | 33.3% |
| qwen3-1.7b-8bit (8bit) | n/a | 0.0% [0.0%, 0.0%] | n/a | 100.0% [100.0%, 100.0%] | 0.0% [0.0%, 0.0%] | 0.0% | 0.0% |
| qwen3-4b-8bit (8bit) | 82.3% | 93.3% [80.0%, 100.0%] | 87.5% | 6.7% [0.0%, 20.0%] | 3.2% [0.0%, 7.4%] | 2.2% | 33.3% |

## Efficiency (§11.5)

| Model | Precision | Hardware | n | Load (s) | Peak VRAM (MB) | p50 (s) | p95 (s) | tok/s | Mean In | Mean Out | Errors |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| openai/gpt-oss-120b | MXFP4 | hosted | 330 | not measured | not measured | not measured | not measured | not measured | 1223.3 | 87.4 | 0 |
| openai/gpt-oss-20b | MXFP4 | hosted | 330 | not measured | not measured | not measured | not measured | not measured | 1223.3 | 89.0 | 0 |
| qwen/qwen3.8-27b | 4-bit | hosted | 330 | not measured | not measured | not measured | not measured | not measured | 1239.0 | 65.9 | 0 |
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

The paired CI uses mean correctness across repeats. McNemar and flips use per-question majority correctness. Holm adjusts McNemar p-values across the displayed pairs. Repeat instability measures the fraction of repeated questions with both outcomes.

| System A | System B | Paired n | Diff (B - A) | 95% CI | McNemar p | Holm p | C->W | W->C | Repeat A | Repeat B | Status |
|---|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---|
| openai/gpt-oss-120b (MXFP4) | openai/gpt-oss-20b (MXFP4) | 110 | -0.0333 | [-0.1061, +0.0364] | 0.3593 | 1.0000 | 12 | 7 | 9.1% | 7.3% | CI includes zero |
| openai/gpt-oss-120b (MXFP4) | qwen/qwen3.8-27b (4-bit) | 110 | +0.1515 | [+0.0848, +0.2242] | 0.0002 | 0.0104 | 2 | 19 | 9.1% | 0.9% | CI excludes zero |
| openai/gpt-oss-120b (MXFP4) | qwen3-0.6b-4bit (4bit) | 110 | -0.5364 | [-0.6273, -0.4485] | 0.0000 | 0.0000 | 59 | 0 | 9.1% | 0.0% | CI excludes zero |
| openai/gpt-oss-120b (MXFP4) | qwen3-0.6b-fp16 (fp16) | 110 | -0.5000 | [-0.5939, -0.4030] | 0.0000 | 0.0000 | 56 | 1 | 9.1% | 0.0% | CI excludes zero |
| openai/gpt-oss-120b (MXFP4) | qwen3-1.7b-4bit (4bit) | 110 | -0.2455 | [-0.3607, -0.1394] | 0.0001 | 0.0051 | 37 | 10 | 9.1% | 0.0% | CI excludes zero |
| openai/gpt-oss-120b (MXFP4) | qwen3-1.7b-8bit (8bit) | 110 | -0.1909 | [-0.2939, -0.0999] | 0.0008 | 0.0331 | 29 | 8 | 9.1% | 0.0% | CI excludes zero |
| openai/gpt-oss-120b (MXFP4) | qwen3-1.7b-fp16 (fp16) | 110 | -0.1727 | [-0.2818, -0.0697] | 0.0043 | 0.1686 | 30 | 11 | 9.1% | 0.0% | CI excludes zero |
| openai/gpt-oss-120b (MXFP4) | qwen3-4b-4bit (4bit) | 110 | -0.0364 | [-0.1333, +0.0606] | 0.5966 | 1.0000 | 18 | 14 | 9.1% | 0.0% | CI includes zero |
| openai/gpt-oss-120b (MXFP4) | qwen3-4b-8bit (8bit) | 110 | +0.0545 | [-0.0273, +0.1273] | 0.2863 | 1.0000 | 8 | 14 | 9.1% | 0.0% | CI includes zero |
| openai/gpt-oss-120b (MXFP4) | qwen3-4b-fp16 (fp16) | 110 | +0.0273 | [-0.0545, +0.1091] | 0.6900 | 1.0000 | 11 | 14 | 9.1% | 0.0% | CI includes zero |
| openai/gpt-oss-120b (MXFP4) | qwen3-8b-4bit (4bit) | 110 | +0.0364 | [-0.0515, +0.1182] | 0.5572 | 1.0000 | 11 | 15 | 9.1% | 0.0% | CI includes zero |
| openai/gpt-oss-120b (MXFP4) | qwen3-8b-8bit (8bit) | 110 | +0.0455 | [-0.0303, +0.1182] | 0.3833 | 1.0000 | 8 | 13 | 9.1% | 0.0% | CI includes zero |
| openai/gpt-oss-120b (MXFP4) | qwen3-8b-fp16 (fp16) | 110 | +0.0727 | [-0.0061, +0.1545] | 0.1516 | 1.0000 | 8 | 16 | 9.1% | 0.0% | CI includes zero |
| openai/gpt-oss-20b (MXFP4) | qwen/qwen3.8-27b (4-bit) | 110 | +0.1848 | [+0.1091, +0.2636] | 0.0000 | 0.0002 | 1 | 23 | 7.3% | 0.9% | CI excludes zero |
| openai/gpt-oss-20b (MXFP4) | qwen3-0.6b-4bit (4bit) | 110 | -0.5030 | [-0.6030, -0.4030] | 0.0000 | 0.0000 | 56 | 2 | 7.3% | 0.0% | CI excludes zero |
| openai/gpt-oss-20b (MXFP4) | qwen3-0.6b-fp16 (fp16) | 110 | -0.4667 | [-0.5667, -0.3636] | 0.0000 | 0.0000 | 53 | 3 | 7.3% | 0.0% | CI excludes zero |
| openai/gpt-oss-20b (MXFP4) | qwen3-1.7b-4bit (4bit) | 110 | -0.2121 | [-0.3303, -0.0970] | 0.0026 | 0.1067 | 36 | 14 | 7.3% | 0.0% | CI excludes zero |
| openai/gpt-oss-20b (MXFP4) | qwen3-1.7b-8bit (8bit) | 110 | -0.1576 | [-0.2667, -0.0545] | 0.0139 | 0.4987 | 27 | 11 | 7.3% | 0.0% | CI excludes zero |
| openai/gpt-oss-20b (MXFP4) | qwen3-1.7b-fp16 (fp16) | 110 | -0.1394 | [-0.2485, -0.0364] | 0.0385 | 1.0000 | 27 | 13 | 7.3% | 0.0% | CI excludes zero |
| openai/gpt-oss-20b (MXFP4) | qwen3-4b-4bit (4bit) | 110 | -0.0030 | [-0.0939, +0.0939] | 1.0000 | 1.0000 | 16 | 17 | 7.3% | 0.0% | CI includes zero |
| openai/gpt-oss-20b (MXFP4) | qwen3-4b-8bit (8bit) | 110 | +0.0879 | [+0.0121, +0.1636] | 0.0266 | 0.8779 | 5 | 16 | 7.3% | 0.0% | CI excludes zero |
| openai/gpt-oss-20b (MXFP4) | qwen3-4b-fp16 (fp16) | 110 | +0.0606 | [-0.0242, +0.1455] | 0.1686 | 1.0000 | 9 | 17 | 7.3% | 0.0% | CI includes zero |
| openai/gpt-oss-20b (MXFP4) | qwen3-8b-4bit (4bit) | 110 | +0.0697 | [-0.0152, +0.1545] | 0.1078 | 1.0000 | 8 | 17 | 7.3% | 0.0% | CI includes zero |
| openai/gpt-oss-20b (MXFP4) | qwen3-8b-8bit (8bit) | 110 | +0.0788 | [-0.0030, +0.1606] | 0.0639 | 1.0000 | 7 | 17 | 7.3% | 0.0% | CI includes zero |
| openai/gpt-oss-20b (MXFP4) | qwen3-8b-fp16 (fp16) | 110 | +0.1061 | [+0.0212, +0.1970] | 0.0241 | 0.8201 | 8 | 21 | 7.3% | 0.0% | CI excludes zero |
| qwen/qwen3.8-27b (4-bit) | qwen3-0.6b-4bit (4bit) | 110 | -0.6879 | [-0.7728, -0.6000] | 0.0000 | 0.0000 | 76 | 0 | 0.9% | 0.0% | CI excludes zero |
| qwen/qwen3.8-27b (4-bit) | qwen3-0.6b-fp16 (fp16) | 110 | -0.6515 | [-0.7425, -0.5606] | 0.0000 | 0.0000 | 72 | 0 | 0.9% | 0.0% | CI excludes zero |
| qwen/qwen3.8-27b (4-bit) | qwen3-1.7b-4bit (4bit) | 110 | -0.3970 | [-0.5001, -0.2999] | 0.0000 | 0.0000 | 47 | 3 | 0.9% | 0.0% | CI excludes zero |
| qwen/qwen3.8-27b (4-bit) | qwen3-1.7b-8bit (8bit) | 110 | -0.3424 | [-0.4425, -0.2455] | 0.0000 | 0.0000 | 40 | 2 | 0.9% | 0.0% | CI excludes zero |
| qwen/qwen3.8-27b (4-bit) | qwen3-1.7b-fp16 (fp16) | 110 | -0.3242 | [-0.4243, -0.2212] | 0.0000 | 0.0000 | 39 | 3 | 0.9% | 0.0% | CI excludes zero |
| qwen/qwen3.8-27b (4-bit) | qwen3-4b-4bit (4bit) | 110 | -0.1879 | [-0.2697, -0.1000] | 0.0000 | 0.0026 | 24 | 3 | 0.9% | 0.0% | CI excludes zero |
| qwen/qwen3.8-27b (4-bit) | qwen3-4b-8bit (8bit) | 110 | -0.0970 | [-0.1667, -0.0333] | 0.0074 | 0.2806 | 13 | 2 | 0.9% | 0.0% | CI excludes zero |
| qwen/qwen3.8-27b (4-bit) | qwen3-4b-fp16 (fp16) | 110 | -0.1242 | [-0.1909, -0.0576] | 0.0013 | 0.0564 | 16 | 2 | 0.9% | 0.0% | CI excludes zero |
| qwen/qwen3.8-27b (4-bit) | qwen3-8b-4bit (4bit) | 110 | -0.1152 | [-0.1909, -0.0484] | 0.0024 | 0.0987 | 15 | 2 | 0.9% | 0.0% | CI excludes zero |
| qwen/qwen3.8-27b (4-bit) | qwen3-8b-8bit (8bit) | 110 | -0.1061 | [-0.1788, -0.0424] | 0.0042 | 0.1672 | 14 | 2 | 0.9% | 0.0% | CI excludes zero |
| qwen/qwen3.8-27b (4-bit) | qwen3-8b-fp16 (fp16) | 110 | -0.0788 | [-0.1486, -0.0091] | 0.0490 | 1.0000 | 13 | 4 | 0.9% | 0.0% | CI excludes zero |
| qwen3-0.6b-4bit (4bit) | qwen3-0.6b-fp16 (fp16) | 110 | +0.0364 | [-0.0091, +0.0909] | 0.2891 | 1.0000 | 2 | 6 | 0.0% | 0.0% | CI includes zero |
| qwen3-0.6b-4bit (4bit) | qwen3-1.7b-4bit (4bit) | 110 | +0.2909 | [+0.1636, +0.4091] | 0.0000 | 0.0017 | 13 | 45 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-4bit (4bit) | qwen3-1.7b-8bit (8bit) | 110 | +0.3455 | [+0.2182, +0.4636] | 0.0000 | 0.0001 | 13 | 51 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-4bit (4bit) | qwen3-1.7b-fp16 (fp16) | 110 | +0.3636 | [+0.2364, +0.4818] | 0.0000 | 0.0001 | 13 | 53 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-4bit (4bit) | qwen3-4b-4bit (4bit) | 110 | +0.5000 | [+0.3909, +0.6091] | 0.0000 | 0.0000 | 6 | 61 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-4bit (4bit) | qwen3-4b-8bit (8bit) | 110 | +0.5909 | [+0.5000, +0.6818] | 0.0000 | 0.0000 | 1 | 66 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-4bit (4bit) | qwen3-4b-fp16 (fp16) | 110 | +0.5636 | [+0.4636, +0.6636] | 0.0000 | 0.0000 | 2 | 64 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-4bit (4bit) | qwen3-8b-4bit (4bit) | 110 | +0.5727 | [+0.4818, +0.6636] | 0.0000 | 0.0000 | 0 | 63 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-4bit (4bit) | qwen3-8b-8bit (8bit) | 110 | +0.5818 | [+0.4909, +0.6727] | 0.0000 | 0.0000 | 0 | 64 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-4bit (4bit) | qwen3-8b-fp16 (fp16) | 110 | +0.6091 | [+0.5182, +0.7091] | 0.0000 | 0.0000 | 1 | 68 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-fp16 (fp16) | qwen3-1.7b-4bit (4bit) | 110 | +0.2545 | [+0.1273, +0.3727] | 0.0002 | 0.0084 | 13 | 41 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-fp16 (fp16) | qwen3-1.7b-8bit (8bit) | 110 | +0.3091 | [+0.1816, +0.4364] | 0.0000 | 0.0007 | 13 | 47 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-fp16 (fp16) | qwen3-1.7b-fp16 (fp16) | 110 | +0.3273 | [+0.2000, +0.4545] | 0.0000 | 0.0002 | 12 | 48 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-fp16 (fp16) | qwen3-4b-4bit (4bit) | 110 | +0.4636 | [+0.3545, +0.5727] | 0.0000 | 0.0000 | 5 | 56 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-fp16 (fp16) | qwen3-4b-8bit (8bit) | 110 | +0.5545 | [+0.4545, +0.6545] | 0.0000 | 0.0000 | 1 | 62 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-fp16 (fp16) | qwen3-4b-fp16 (fp16) | 110 | +0.5273 | [+0.4364, +0.6273] | 0.0000 | 0.0000 | 1 | 59 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-fp16 (fp16) | qwen3-8b-4bit (4bit) | 110 | +0.5364 | [+0.4455, +0.6273] | 0.0000 | 0.0000 | 0 | 59 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-fp16 (fp16) | qwen3-8b-8bit (8bit) | 110 | +0.5455 | [+0.4545, +0.6455] | 0.0000 | 0.0000 | 0 | 60 | 0.0% | 0.0% | CI excludes zero |
| qwen3-0.6b-fp16 (fp16) | qwen3-8b-fp16 (fp16) | 110 | +0.5727 | [+0.4727, +0.6727] | 0.0000 | 0.0000 | 1 | 64 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-4bit (4bit) | qwen3-1.7b-8bit (8bit) | 110 | +0.0545 | [-0.0182, +0.1273] | 0.2101 | 1.0000 | 5 | 11 | 0.0% | 0.0% | CI includes zero |
| qwen3-1.7b-4bit (4bit) | qwen3-1.7b-fp16 (fp16) | 110 | +0.0727 | [+0.0182, +0.1273] | 0.0386 | 1.0000 | 2 | 10 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-4bit (4bit) | qwen3-4b-4bit (4bit) | 110 | +0.2091 | [+0.1091, +0.3091] | 0.0001 | 0.0058 | 6 | 29 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-4bit (4bit) | qwen3-4b-8bit (8bit) | 110 | +0.3000 | [+0.1909, +0.4000] | 0.0000 | 0.0000 | 4 | 37 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-4bit (4bit) | qwen3-4b-fp16 (fp16) | 110 | +0.2727 | [+0.1725, +0.3727] | 0.0000 | 0.0002 | 6 | 36 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-4bit (4bit) | qwen3-8b-4bit (4bit) | 110 | +0.2818 | [+0.1727, +0.4000] | 0.0000 | 0.0001 | 6 | 37 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-4bit (4bit) | qwen3-8b-8bit (8bit) | 110 | +0.2909 | [+0.1909, +0.3909] | 0.0000 | 0.0000 | 5 | 37 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-4bit (4bit) | qwen3-8b-fp16 (fp16) | 110 | +0.3182 | [+0.2182, +0.4182] | 0.0000 | 0.0000 | 4 | 39 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-8bit (8bit) | qwen3-1.7b-fp16 (fp16) | 110 | +0.0182 | [-0.0273, +0.0727] | 0.7266 | 1.0000 | 3 | 5 | 0.0% | 0.0% | CI includes zero |
| qwen3-1.7b-8bit (8bit) | qwen3-4b-4bit (4bit) | 110 | +0.1545 | [+0.0545, +0.2636] | 0.0076 | 0.2824 | 10 | 27 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-8bit (8bit) | qwen3-4b-8bit (8bit) | 110 | +0.2455 | [+0.1455, +0.3455] | 0.0000 | 0.0002 | 4 | 31 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-8bit (8bit) | qwen3-4b-fp16 (fp16) | 110 | +0.2182 | [+0.1182, +0.3182] | 0.0001 | 0.0058 | 7 | 31 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-8bit (8bit) | qwen3-8b-4bit (4bit) | 110 | +0.2273 | [+0.1182, +0.3364] | 0.0001 | 0.0057 | 8 | 33 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-8bit (8bit) | qwen3-8b-8bit (8bit) | 110 | +0.2364 | [+0.1452, +0.3364] | 0.0000 | 0.0014 | 6 | 32 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-8bit (8bit) | qwen3-8b-fp16 (fp16) | 110 | +0.2636 | [+0.1727, +0.3636] | 0.0000 | 0.0001 | 4 | 33 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-fp16 (fp16) | qwen3-4b-4bit (4bit) | 110 | +0.1364 | [+0.0364, +0.2455] | 0.0167 | 0.5836 | 10 | 25 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-fp16 (fp16) | qwen3-4b-8bit (8bit) | 110 | +0.2273 | [+0.1182, +0.3273] | 0.0000 | 0.0023 | 6 | 31 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-fp16 (fp16) | qwen3-4b-fp16 (fp16) | 110 | +0.2000 | [+0.0909, +0.3091] | 0.0007 | 0.0306 | 9 | 31 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-fp16 (fp16) | qwen3-8b-4bit (4bit) | 110 | +0.2091 | [+0.1000, +0.3182] | 0.0004 | 0.0198 | 9 | 32 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-fp16 (fp16) | qwen3-8b-8bit (8bit) | 110 | +0.2182 | [+0.1182, +0.3182] | 0.0001 | 0.0037 | 6 | 30 | 0.0% | 0.0% | CI excludes zero |
| qwen3-1.7b-fp16 (fp16) | qwen3-8b-fp16 (fp16) | 110 | +0.2455 | [+0.1455, +0.3455] | 0.0000 | 0.0004 | 5 | 32 | 0.0% | 0.0% | CI excludes zero |
| qwen3-4b-4bit (4bit) | qwen3-4b-8bit (8bit) | 110 | +0.0909 | [+0.0091, +0.1727] | 0.0525 | 1.0000 | 6 | 16 | 0.0% | 0.0% | CI excludes zero |
| qwen3-4b-4bit (4bit) | qwen3-4b-fp16 (fp16) | 110 | +0.0636 | [-0.0091, +0.1364] | 0.1435 | 1.0000 | 5 | 12 | 0.0% | 0.0% | CI includes zero |
| qwen3-4b-4bit (4bit) | qwen3-8b-4bit (4bit) | 110 | +0.0727 | [-0.0182, +0.1636] | 0.1686 | 1.0000 | 9 | 17 | 0.0% | 0.0% | CI includes zero |
| qwen3-4b-4bit (4bit) | qwen3-8b-8bit (8bit) | 110 | +0.0818 | [+0.0000, +0.1636] | 0.0931 | 1.0000 | 7 | 16 | 0.0% | 0.0% | CI includes zero |
| qwen3-4b-4bit (4bit) | qwen3-8b-fp16 (fp16) | 110 | +0.1091 | [+0.0182, +0.2000] | 0.0290 | 0.9267 | 7 | 19 | 0.0% | 0.0% | CI excludes zero |
| qwen3-4b-8bit (8bit) | qwen3-4b-fp16 (fp16) | 110 | -0.0273 | [-0.0818, +0.0273] | 0.5078 | 1.0000 | 6 | 3 | 0.0% | 0.0% | CI includes zero |
| qwen3-4b-8bit (8bit) | qwen3-8b-4bit (4bit) | 110 | -0.0182 | [-0.0909, +0.0455] | 0.7905 | 1.0000 | 8 | 6 | 0.0% | 0.0% | CI includes zero |
| qwen3-4b-8bit (8bit) | qwen3-8b-8bit (8bit) | 110 | -0.0091 | [-0.0818, +0.0636] | 1.0000 | 1.0000 | 8 | 7 | 0.0% | 0.0% | CI includes zero |
| qwen3-4b-8bit (8bit) | qwen3-8b-fp16 (fp16) | 110 | +0.0182 | [-0.0455, +0.0909] | 0.7905 | 1.0000 | 6 | 8 | 0.0% | 0.0% | CI includes zero |
| qwen3-4b-fp16 (fp16) | qwen3-8b-4bit (4bit) | 110 | +0.0091 | [-0.0727, +0.0909] | 1.0000 | 1.0000 | 9 | 10 | 0.0% | 0.0% | CI includes zero |
| qwen3-4b-fp16 (fp16) | qwen3-8b-8bit (8bit) | 110 | +0.0182 | [-0.0545, +0.0909] | 0.8145 | 1.0000 | 8 | 10 | 0.0% | 0.0% | CI includes zero |
| qwen3-4b-fp16 (fp16) | qwen3-8b-fp16 (fp16) | 110 | +0.0455 | [-0.0273, +0.1273] | 0.3593 | 1.0000 | 7 | 12 | 0.0% | 0.0% | CI includes zero |
| qwen3-8b-4bit (4bit) | qwen3-8b-8bit (8bit) | 110 | +0.0091 | [-0.0455, +0.0636] | 1.0000 | 1.0000 | 4 | 5 | 0.0% | 0.0% | CI includes zero |
| qwen3-8b-4bit (4bit) | qwen3-8b-fp16 (fp16) | 110 | +0.0364 | [-0.0182, +0.0911] | 0.3438 | 1.0000 | 3 | 7 | 0.0% | 0.0% | CI includes zero |
| qwen3-8b-8bit (8bit) | qwen3-8b-fp16 (fp16) | 110 | +0.0273 | [-0.0182, +0.0727] | 0.4531 | 1.0000 | 2 | 5 | 0.0% | 0.0% | CI includes zero |
