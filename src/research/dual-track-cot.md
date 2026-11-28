---
title: "Dual-Track CoT: budget-aware stepwise guidance for small LMs"
date: 2026-01-15
venue: CS685 Advanced NLP, UMass Amherst
lead: Two fine-tuned 8B models, one proposing reasoning steps and one scoring them, under a hard global token budget. Separating generation from evaluation only works if both models are trained for their roles. Prompted but untrained, the same pair scores 24% where a single model answering directly scores 78%.
topics:
  [chain-of-thought, process-supervision, llm-reasoning, fine-tuning, qlora, gsm8k]
image:
subimages:
references:
  - title: "Dual-Track CoT (paper)"
    url: https://arxiv.org/abs/2604.25039
    author: Chatterjee, Patil, Ramesh
  - title: DualTrack-COT source code
    url: https://github.com/atharvadpatil/DualTrack-COT
    author: Sagnik Chatterjee
  - title: "Self-Consistency Improves Chain of Thought Reasoning in Language Models"
    url: https://arxiv.org/abs/2203.11171
    author: Wang et al., 2023
  - title: "Tree of Thoughts: Deliberate Problem Solving with Large Language Models"
    url: https://arxiv.org/abs/2305.10601
    author: Yao et al., 2023
  - title: "Let's Verify Step by Step"
    url: https://arxiv.org/abs/2305.20050
    author: Lightman et al.
  - title: "Math-Shepherd: Verify and Reinforce LLMs Step-by-step without Human Annotations"
    url: https://arxiv.org/abs/2312.08935
    author: Wang et al., 2024
---

_Course project for CS685 Advanced Natural Language Processing, UMass Amherst, Fall 2025. Joint work with Atharva Patil and Sricharan Ramesh. Code on [GitHub](https://github.com/atharvadpatil/DualTrack-COT)._

_Read the full [paper](https://arxiv.org/abs/2604.25039)_

## Motivation

Chain-of-thought prompting works well for large models. Smaller ones, around 8B parameters, still fall apart on multi-step math reasoning. The standard remedies, self-consistency (Wang et al., 2023), Tree-of-Thoughts (Yao et al., 2023), and critique-revise loops (Zheng et al., 2024), improve accuracy at significant token cost, and none of them offer step-level control during generation. Process-supervised approaches like STEPCO (Wu et al., 2024) and Math-Shepherd (Wang et al., 2024) intervene only *after* a full chain exists, so tokens get spent on steps that follow an undetected early mistake.

We wanted to know whether separating step generation from step evaluation, with both done by fine-tuned small models, could buy reasonable accuracy under hard token constraints. The practical target is on-device or cost-constrained settings where sampling 40 chains and majority-voting is not an option.

## Approach

The system has two components, both built on Llama 3.1 8B Instruct (4-bit quantized via bitsandbytes, fine-tuned with QLoRA through Unsloth).

The Decomposer generates the next reasoning step given the problem and all previously accepted steps. It is trained on a stepwise reformulation of GSM8K where each problem expands into T training instances, one per step in the gold solution, with the input being the problem plus partial history and the target being the next gold step. That gave roughly 34k instances from 7,473 problems. The output format is constrained to either `STEP: <computation>` or `FINAL_ANSWER: <number>`.

The Evaluator scores a candidate step on a 0 to 3 scale and returns a short feedback sentence. It is trained on PRM-800K, a process reward modeling dataset with step-level quality labels. The rubric is deliberately coarse: 3 is correct and helpful, 2 mostly correct with minor issues, 1 partially correct with important mistakes, 0 wrong or irrelevant.

At inference the two interact in a loop. The Decomposer proposes a step, the Evaluator scores it, and a score above 1 accepts it. Otherwise the Evaluator's feedback goes back as a hint and the Decomposer retries, up to a fixed limit. A global token budget tracks consumption across both models.

### Rejection cache

Early experiments kept hitting the same failure: the Decomposer would get stuck regenerating minor rephrasings of the same bad step, and each failed attempt cost Evaluator tokens for no information.

We added a rejection cache that normalizes steps into math fingerprints, stripping natural language and keeping only numbers and arithmetic operators. Before calling the Evaluator, the system checks whether the fingerprint duplicates an already-accepted step or matches a previously rejected low-scoring one. If it does, the system synthesizes feedback asking for a different sub-calculation and spends no Evaluator tokens.

We also tried an embedding-based variant with `all-MiniLM-L6-v2`. It did worse, 60% against 70% accuracy at the same budget, because embeddings cannot distinguish `10 + 20 = 30` from `10 + 20 = 40`. The two look nearly identical in embedding space. The lexical fingerprint is crude and avoids exactly that failure.

### What we dropped

Two ideas did not survive early experiments.

Multi-criterion scoring, with logical validity, relevance, consistency, efficiency, and token cost as separate dimensions, produced unstable scores; the Evaluator would contradict itself between dimensions. We collapsed everything into a single 0 to 3 score.

Beam search over steps collapsed to near-identical beams under greedy token generation, burning budget without adding diversity. We went with single-path generation plus retries.

## Results

Evaluated on 50 held-out GSM8K problems. We report 95% Wilson confidence intervals, since n=50 is small enough that normal approximations are unreliable.

### Unconstrained setting

| Method                                    | Accuracy | 95% CI         |
| ----------------------------------------- | -------- | -------------- |
| Plain CoT (single model, direct answer)   | 78.0%    | [64.8%, 87.2%] |
| Dual CoT, few-shot only, no fine-tuning   | 24.0%    | [14.3%, 37.4%] |
| Fine-tuned Decomposer only (no Evaluator) | 68.0%    | [54.2%, 79.2%] |
| Fine-tuned Dual CoT                       | 72.0%    | [58.3%, 82.5%] |

The non-fine-tuned Dual CoT at 24% was the clearest result in the whole project: naive prompted multi-step reasoning actively hurts when the models are not trained for their roles. The models could not produce calibrated intermediate steps, the Evaluator gave noisy scores, and the system often never produced the `FINAL_ANSWER` token at all.

Fine-tuning recovers most of the gap. The Decomposer alone reaches 68%, and adding the Evaluator brings it to 72%. That 4-point difference is not statistically significant at n=50, since the intervals overlap, though the Dual CoT variant does expose interpretable intermediate reasoning, so you can see exactly where and why the model went wrong.

The plain CoT baseline at 78% needs explaining. It sees the entire problem in one forward pass with none of the overhead of structured interaction. Our system pays a tax for the step-by-step protocol: more calls, more formatting tokens, more chances for the Evaluator to mis-score a good step. Whether that tax buys anything is the question the budget experiments were meant to answer.

### Token-constrained setting

We varied the global token budget from 100 to 600 tokens, running with and without the rejection cache:

- At 100 tokens, 12% accuracy for both variants. Not enough budget to finish most problems.
- At 300 tokens, around 60%. Most simple problems are solvable.
- At 600 tokens, 70%, where both variants converge.
- The rejection cache gave consistent 2-point gains at intermediate budgets of 200, 400, and 500 tokens, which is where saving tokens matters most.

The cache never hurts, and it helps when resources are scarce. At high budgets the system can recover from redundant steps anyway, so the cache stops mattering.

## Error analysis

We inspected all 50 trajectories by hand.

Evaluator mis-scoring was the most frequent problem, in three flavors.

1. *Over-penalizing correct steps.* The Decomposer produces a valid step, the Evaluator marks it wrong, and the trajectory gets pushed toward a worse interpretation. This is the harmful case, where correct progress is actively derailed.

2. *Approving conceptually wrong steps.* The Evaluator checks local arithmetic and misses global errors. The Decomposer misreads "150%" as "0.15", the subsequent multiplication is internally consistent, and the Evaluator approves. Or the Decomposer hallucinates specific calendar years when the problem only gives ages, and the Evaluator accepts it because the arithmetic within the hallucinated timeline is valid.

3. *Missing loops.* The Decomposer repeats the same content across several steps and the Evaluator keeps scoring it highly. No progress, plenty of tokens.

The Decomposer ignoring feedback was a separate pattern. The Evaluator correctly identifies an error and gives a useful hint, and the Decomposer regenerates the same flawed structure anyway. Conditioning on natural-language hints seems not to be enough to redirect generation when the reasoning plan has to change, rather than a single arithmetic detail.

Conceptual errors in decomposition clustered around problems that track quantities over time: motion, rates, inventory. The Decomposer loses track of conserved quantities or misapplies relationships between stages. Each step looks locally plausible while the whole thing drifts toward a wrong answer, and the Evaluator, trained only on step-level ratings, has no way to see that.

Arithmetic errors surviving evaluation were less frequent, and they showed that even explicit step-level scoring leaves gaps when the math is embedded in free-form text.

Our system fails differently from the plain CoT baseline. Plain CoT tends to make one early algebraic mistake and never revisit it. Dual CoT gets local computations right more often and is vulnerable to evaluator-induced detours, looping, and conceptual drift. In many failed cases the correct answer was one or two conceptual fixes away and the interaction loop could not get there.

## My contributions

I was responsible for:

- Fine-tuning and optimization of both models for structured reasoning, including working within Colab Pro memory constraints (sequence lengths, batch sizes, gradient accumulation)
- Construction and curation of the stepwise GSM8K training dataset and preparation of PRM-800K evaluation data
- Systematic benchmarking of the fine-tuned Dual CoT against the base Llama model across all configurations
- Qualitative error analysis on Problems 16 to 30 and 46 to 50

## Takeaways

Process supervision helps, and the Evaluator is the bottleneck. Step-level scoring catches errors that would propagate in standard CoT, and when the Evaluator is wrong it is worse than having no evaluator at all. Training it on scalar ratings alone, without explicit correction supervision, limits how useful it can be. Training it on hint generation or correction would be the obvious next move.

Hard budgets exposed which parts of the system waste computation, mostly repeated evaluations of similar bad steps, and that is what motivated the rejection cache. They also forced us to account for the interaction protocol's overhead, since every structured turn costs formatting tokens a single-pass approach never pays.

For math, symbolic matching beat learned similarity. The embedding-based cache conflates numerical correctness with semantic similarity, and when the difference between right and wrong is a single digit, exact symbolic matching after normalization is the better tool than dense retrieval.

Two uncalibrated small models working together did far worse than a single model answering directly. They have to be trained for their roles in the pipeline, which matches the broader finding that multi-agent systems need coordinated training rather than coordinated prompting.

## Future work

Hint-supervised Evaluator training, where the Evaluator is trained to output both a score and a targeted explanation of what is wrong, on correction examples rather than ratings.

Revision-supervised Decomposer training, on data of the form (problem + bad step + evaluator hint) → corrected step, so the Decomposer learns to incorporate feedback instead of merely seeing it in context.

Tiny Recursive Models (TRMs) for multi-pass refinement of intermediate reasoning states. Recursive architectures line up with our step-based framework and might address the conceptual drift problem through structured, iterative correction.

ref: [DualTrack-COT](https://github.com/atharvadpatil/DualTrack-COT)
