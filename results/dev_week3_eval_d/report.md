# Week 3 Dev-Split Evaluation & Error Taxonomy Report (Member D)

Evaluated across Member A's local dev runs (`runs/local/`) and Member C's hosted dev runs (`runs/hosted/e3_hosted_dev/`).

## 1. Overall Metrics Comparison

| Experiment | Model | N | Strict Correct | Soft Recall | Format OK | Cit Prec | Cit Rec | Abst Recall | False Ans | Error Rate |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `e0_closed_book` | `qwen3-0.6b-4bit` | 96 | 0.0% | 3.1% | 0.0% | N/A | N/A | N/A | N/A | 100.0% |
| `e0_closed_book` | `qwen3-8b-4bit` | 96 | 0.0% | 8.8% | 0.0% | N/A | N/A | N/A | N/A | 100.0% |
| `e4_oracle_dev` | `qwen3-0.6b-4bit` | 96 | 0.0% | 6.8% | 20.8% | 100.0% | 62.5% | N/A | N/A | 100.0% |
| `e4_oracle_dev` | `qwen3-8b-4bit` | 96 | 70.8% | 80.8% | 95.8% | 100.0% | 91.7% | N/A | N/A | 21.9% |
| `e4_retrieved_dev` | `qwen3-0.6b-4bit` | 96 | 0.0% | 1.4% | 58.3% | 69.4% | 35.4% | N/A | N/A | 100.0% |
| `e4_retrieved_dev` | `qwen3-8b-4bit` | 96 | 70.8% | 84.8% | 100.0% | 85.4% | 93.8% | N/A | N/A | 21.9% |

## 2. Error Taxonomy Breakdown

| Experiment | Model | Missing Key Fact | Partial Answer | Over-Abstention | False Answer | Format Failure | Invalid Cit |
|---|---|---:|---:|---:|---:|---:|---:|
| `e0_closed_book` | `qwen3-0.6b-4bit` | 66 | 6 | 0 | 0 | 96 | 0 |
| `e0_closed_book` | `qwen3-8b-4bit` | 54 | 18 | 0 | 0 | 96 | 0 |
| `e4_oracle_dev` | `qwen3-0.6b-4bit` | 51 | 6 | 21 | 0 | 75 | 6 |
| `e4_oracle_dev` | `qwen3-8b-4bit` | 6 | 9 | 3 | 0 | 3 | 0 |
| `e4_retrieved_dev` | `qwen3-0.6b-4bit` | 30 | 0 | 51 | 0 | 45 | 3 |
| `e4_retrieved_dev` | `qwen3-8b-4bit` | 3 | 18 | 0 | 0 | 0 | 0 |

## 3. Reliability by Question Type (Strict Correctness — E4 Retrieved Local Dev)

| Model | conditional | factual | multi_section | numeric | procedural |
|---|---:|---:|---:|---:|---:|
| `qwen3-0.6b-4bit` | 0.0% | 0.0% | 0.0% | 0.0% | 0.0% |
| `qwen3-8b-4bit` | 50.0% | 80.0% | 75.0% | 80.0% | 66.7% |
