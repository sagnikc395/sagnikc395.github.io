---
kind: research
title: "Dual-Track CoT: budget-aware stepwise guidance for small LMs"
date: 2026-01-15
venue: CS685, UMass Amherst
lead: Two fine-tuned 8B models, one proposing reasoning steps and one scoring them, under a hard global token budget. Separating generation from evaluation only works if both models are trained for their roles. Prompted but untrained, the same pair scores 24% where a single model answering directly scores 78%.
topics:
  [chain-of-thought, process-supervision, llm-reasoning, fine-tuning, qlora, gsm8k]
image:
subimages:
references:
  - title: "Dual-Track CoT (paper)"
    url: https://arxiv.org/abs/2604.25039
    author: Chatterjee, Patil, Ramesh
  - title: DualTrack-COT
    url: https://github.com/sagnikc395/DualTrack-COT
    author: Sagnik Chatterjee
  - title: "Write-up: Dual-Track CoT"
    url: /blog/dual_track_cot
    author: Sagnik Chatterjee
  - title: "Let's Verify Step by Step"
    url: https://arxiv.org/abs/2305.20050
    author: Lightman et al.
  - title: "Math-Shepherd: Verify and Reinforce LLMs Step-by-step without Human Annotations"
    url: https://arxiv.org/abs/2312.08935
    author: Wang et al.
---

## The question

Chain-of-thought works for large models. Around 8B parameters it stops working on multi-step math, and the usual fixes, self-consistency and Tree-of-Thoughts and critique-revise loops, buy accuracy with tokens. None of them give step-level control while the chain is being generated, so tokens keep getting spent on steps that follow a mistake nobody has caught yet.

We wanted to know whether splitting the work across two small fine-tuned models, one that proposes a step and one that judges it, could hold up under a hard token budget. The target is on-device and cost-constrained settings, where sampling 40 chains and majority-voting is not available.

## The system

Both halves are Llama 3.1 8B Instruct, 4-bit quantized through bitsandbytes and fine-tuned with QLoRA under Unsloth.

The Decomposer proposes the next reasoning step given the problem and the steps already accepted. It is trained on a stepwise reformulation of GSM8K where each problem becomes one training instance per step of the gold solution, roughly 34k instances from 7,473 problems, with output constrained to `STEP: <computation>` or `FINAL_ANSWER: <number>`.

The Evaluator scores the proposed step and returns a short piece of feedback, trained on PRM-800K. A passing score accepts the step; a failing one sends the feedback back as a hint and the Decomposer retries, up to a limit. A global token budget counts consumption across both models, and generation stops when the budget runs out.

Two supporting pieces came out of watching it fail. A `TokenBudget` enforces the constraint rather than reporting on it. A `RejectionCache` normalizes each step to a mathematical fingerprint, keeping only numbers and operators, so the system can recognize that it is about to re-propose a step it already rejected without paying the Evaluator to say so again.

## Results

Fifty held-out GSM8K problems, with 95% Wilson intervals because n=50 is too small for a normal approximation.

| Method                                    | Accuracy | 95% CI         |
| ----------------------------------------- | -------- | -------------- |
| Plain CoT (single model, direct answer)   | 78.0%    | [64.8%, 87.2%] |
| Dual CoT, few-shot only, no fine-tuning   | 24.0%    | [14.3%, 37.4%] |
| Fine-tuned Decomposer only (no Evaluator) | 68.0%    | [54.2%, 79.2%] |
| Fine-tuned Dual CoT                       | 72.0%    | [58.3%, 82.5%] |

The 24% row is the one I keep coming back to. Two capable models, prompted into roles they were not trained for, do dramatically worse than one model answering the question directly. Multi-agent systems need coordinated training, not coordinated prompting.

Fine-tuning recovers most of it, and the Evaluator adds 4 points on top of the Decomposer alone, which is inside the overlap of the intervals at this sample size. The plain CoT baseline still wins at 78%, because it sees the whole problem in one pass and pays none of the protocol's formatting overhead.

Under budget, from 100 to 600 tokens, the rejection cache gives consistent 2-point gains at the intermediate budgets of 200, 400 and 500 tokens, and both variants converge at 600. An embedding-based cache using `all-MiniLM-L6-v2` did worse, 60% against 70% at the same budget, because embeddings cannot tell `10 + 20 = 30` from `10 + 20 = 40`.

## Where it breaks

Hand-inspecting all 50 trajectories, the Evaluator is the bottleneck. It over-penalizes correct steps and pushes the trajectory somewhere worse, approves steps whose local arithmetic is fine while the premise is wrong, and keeps scoring a looping Decomposer highly. When the Evaluator is wrong it is worse than having no Evaluator at all.

The Decomposer also ignores good feedback. The Evaluator identifies the error, writes a useful hint, and the Decomposer regenerates the same flawed structure. Conditioning on a natural-language hint does not seem to be enough to change a reasoning plan, as opposed to a single arithmetic detail.

The full error taxonomy, the budget sweep and the derivation are in the [write-up](/blog/dual_track_cot).

ref: [DualTrack-COT](https://github.com/sagnikc395/DualTrack-COT)
