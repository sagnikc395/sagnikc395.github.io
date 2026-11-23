---
draft: true
kind: research
title: "Decodability is not localization: tracing math errors in Qwen2.5-Math"
date: 2026-09-03
lead: A linear probe on Qwen2.5-Math-1.5B reads "this trace has gone wrong" at AUROC 0.866, but names the first wrong step only 28.9% of the time, and fires on 39% of solutions that were correct all along. Ranking a trace and thresholding one turn out to be different problems.
topics: [mechanistic-interpretability, probing, llm-reasoning, processbench, qwen, error-detection]
image: https://raw.githubusercontent.com/sagnikc395/tracing-math/main/results/figures/gap.png
subimages:
  - https://raw.githubusercontent.com/sagnikc395/tracing-math/main/results/figures/predictive_results.png
  - https://raw.githubusercontent.com/sagnikc395/tracing-math/main/results/figures/transfer_and_causal.png
  - https://raw.githubusercontent.com/sagnikc395/tracing-math/main/results/figures/method_and_trajectory.png
references:
  - title: tracing-math
    url: https://github.com/sagnikc395/tracing-math
    author: Sagnik Chatterjee
  - title: "REPORT.md: comprehensive report"
    url: https://github.com/sagnikc395/tracing-math/blob/main/REPORT.md
    author: Sagnik Chatterjee
  - title: "Qwen2.5-Math Technical Report"
    url: https://arxiv.org/abs/2409.12122
    author: Yang et al.
  - title: "ProcessBench: Identifying Process Errors in Mathematical Reasoning"
    url: https://aclanthology.org/2025.acl-long.50/
    author: Zheng et al.
  - title: "GSM8K"
    url: https://arxiv.org/abs/2110.14168
    author: Cobbe et al.
  - title: "MATH"
    url: https://arxiv.org/abs/2103.03874
    author: Hendrycks et al.
  - title: "OlympiadBench"
    url: https://arxiv.org/abs/2402.14008
    author: He et al.
  - title: "Omni-MATH"
    url: https://arxiv.org/abs/2410.07985
    author: Gao et al.
---

## What this project does

Language models can write step-by-step math. I wanted a different question: while a model *reads* a fixed solution, does it register internally the moment the reasoning stops being correct, and can we read that out?

This project probes `Qwen/Qwen2.5-Math-1.5B-Instruct` on [ProcessBench](https://aclanthology.org/2025.acl-long.50/) traces (GSM8K, MATH, OlympiadBench, Omni-MATH). The model never generates the traces. It reads each one in a single causal forward pass, and a linear probe on the residual stream is asked to predict `invalid_so_far`: 1 if the prefix has already passed the first annotated error, 0 otherwise.

The probe decodes the signal well and localizes it badly. Ranking and thresholding tell different stories, and only thresholding can be deployed.

- AUROC 0.866 [0.849, 0.884] on 4,985 held-out boundaries (669 traces) at layer 23, so the signal is clearly there.
- Exact first-error accuracy 28.9%, correct-trace rejection 61.2%, 38.8% false alarms on fully correct solutions, and detection about 0.59 steps late on average.
- Within-trace AUROC 0.968, because any monotone score paired with the persistent label looks perfect inside a trace.
- Ranking transfers across sources: all 12 off-diagonal AUROCs stay above 0.739. The threshold does not. Going from GSM8K to OlympiadBench, Process F1 collapses from 0.253 to 0.055, with 97% false alarms on correct Olympiad traces.
- The causal test is gated inconclusive. The model's own `P(Yes) - P(No)` verdict on "does this prefix contain an error?" came out below chance (AUROC 0.342) on held-out boundaries, so the steering assay has no valid behavioral readout to perturb.

All numbers are from frozen artifacts on a single 60/20/20 problem-grouped split (seed 42). There is no activation patching result here, because the corrections are not yet human-verified.

> Full numbers, intervals, and the artifact map are in [`REPORT.md`](https://github.com/sagnikc395/tracing-math/blob/main/REPORT.md).

## The gap in one figure

![Decoding versus localization, the late crossing, and transfer](https://raw.githubusercontent.com/sagnikc395/tracing-math/main/results/figures/gap.png)

Mean probe score is 0.341 one step before the error, 0.559 at onset, 0.680 one step after, and 0.731 two steps after, against a selected threshold of 0.645. The score ramps rather than steps, so a fixed threshold always crosses late. Correct traces drift upward on the same ramp with no error to explain it. The fourth panel shows ranking transfer holding while thresholded F1 collapses moving from short GSM8K traces to long Olympiad ones.

Local copies (served from this site): `/assets/images/tracing-math/gap.png` · `/assets/images/tracing-math/intervention.png`

## How it works

`Qwen2.5-Math-1.5B-Instruct` has a 1,536-dim residual stream and 29 hidden-state indices including embeddings. I kept 3,360 ProcessBench traces, dropping 40 that ran past 2,048 tokens, for 24,909 step boundaries. Each prompt wraps the steps as:

```text
[Step 0]
<step text>
<<END_STEP_0>>
...
[Question] Is the reasoning valid through the last step? Answer exactly CORRECT or INCORRECT.
```

States are recorded at the final token of each `<<END_STEP_*>>` marker. The pass is causal, so later tokens cannot affect earlier boundaries. A natural-token boundary control shows the same signal at the last natural step token.

![Method, score trajectory around the error, and nuisance controls](https://raw.githubusercontent.com/sagnikc395/tracing-math/main/results/figures/method_and_trajectory.png)

The split is grouped by problem rather than by trace: problems normalized (whitespace and case fold), SHA-1 grouped by the first 16 hex chars, stratified by source × has-error, then SHA-256 ordered into 60/20/20. Test holds 669 traces (432 erroneous, 237 correct) and 2,181 positive against 2,804 negative boundaries.

The probe is a standardized, class-balanced L2 logistic per layer, `P(y=1|h) = σ(wᵀh + b)`. `C ∈ {0.01, 0.1, 1, 10}` is selected by validation AUROC, the threshold on a `0.05…0.95 step 0.005` grid by validation Process F1, and the layer by validation Process F1, which picked layer 23, `C=0.01`, threshold 0.645. It is refit on train+val and evaluated once on test with a whole-trace bootstrap. The predicted first error is the first threshold crossing, or -1. Every control gets the same selection budget.

| Run | What | Output |
|---|---|---|
| Exp 1 | Extraction + probes + controls + transfer + gated verdict intervention (GPU) | `artifacts/qwen2.5-math-1.5b/` |
| Exp 2 | CPU follow-up on frozen predictions | `artifacts/experiment2_cpu/` |
| 3A | Matched onset transition probe `h[e]-h[e-1]` | `artifacts/experiment3_extended/transition_probe/` |
| 3B | Natural-token vs marker boundary control | `artifacts/experiment3_extended/boundary_control/` |
| 3C | Conditional `N` vs `N+H` nuisance comparison | `artifacts/experiment3_extended/conditional_hidden_state/` |
| 3D | Visible-prefix MiniLM baseline | consolidated in report |
| 3E | Counterfactual patching | pending (135 drafted, 25 withheld, verification gate) |

## What the probe actually does

![Predictive results across layers and error types](https://raw.githubusercontent.com/sagnikc395/tracing-math/main/results/figures/predictive_results.png)

Layer 23 on test: AUROC 0.866, AP 0.843, balanced accuracy 0.780, step F1 0.743, Process F1 0.393, exact trace outcome 0.404, detection somewhere 0.887, within-1-step 0.593, within-2-steps 0.727. The best test AUROC, 0.868 at layer 22, was not selected, because the layer choice was locked on validation.

Controls on the same traces with the same budget: TF-IDF on the current step reaches 0.733, position 0.730, shuffled-label 0.518. With equal-budget tuning, joint text+metadata gets to 0.810, and metadata plus final answer, an oracle that no online detector could use, reaches 0.874. Against a matched visible-text baseline (mean-pooled `all-MiniLM-L6-v2`, AUROC 0.753) the hidden probe is ahead, though that is one unpaired post-hoc run and does not rule out stronger text encoders. Adding hidden state to text+metadata improves AUROC by 0.059 [0.041, 0.075].

Transfer at layer 23, training per source and testing on all:

- AUROC holds, with mean off-diagonal 0.805 against diagonal 0.845.
- Process F1 does not, with mean off-diagonal 0.261 against 0.336, and GSM8K to OlympiadBench worst at 0.055 even though AUROC there is 0.753.

These are four sources inside one benchmark construction rather than four independent datasets, and they say nothing about another model family.

![Transfer matrices and the gated causal assay](https://raw.githubusercontent.com/sagnikc395/tracing-math/main/results/figures/transfer_and_causal.png)

The temporal checks are post-hoc and not independent of each other. Circularly shifting scores within traces destroys exact localization (null 0.164 against observed 0.289, p=0.0002) and within-one-step (null 0.436 against 0.593, p=0.0002). Mean onset jump is 0.257 against a matched correct-trace placebo of 0.113, a difference of 0.144 [0.096, 0.193]. Subtracting the first step per trace leaves AUROC 0.881. A transition probe on `h[e]-h[e-1]` gives AUROC 0.769 [0.713, 0.820], with placebo reuse up to 46× and residual matching imbalance.

False alarms scale with length, which is the main failure mode. In the shortest trace quartile, complete-trace accuracy is 0.491 and correct rejection 0.719; in the longest, 0.264 and 0.350. By token count, correct rejection falls from 0.792 to 0.231. GSM8K sits at 0.512 against OlympiadBench 0.298.

## Why the causal test is inconclusive

The direction `v = w/‖w‖` scaled by `σᵥ` was steered at `h' = h + α·σᵥ·v` for `α ∈ {-4,-2,-1,0,1,2,4}` on 256 held-out boundaries, read out as `m = P(Yes) - P(No)` under `step-error-yes-no-v1` teacher forcing.

Without steering the baseline is AUROC 0.342 at specificity 0.203; an earlier CORRECT/INCORRECT readout gave 0.283 and 0. The pipeline gates causal analysis on AUROC above 0.5 with nonzero specificity, so this is recorded as a diagnostic of the assay rather than evidence about the model. Paired changes at every dose include zero, the slope is -0.00012, and there is no advantage over 20 random orthogonal directions.

![Paired change in verdict score, where every interval covers zero](https://raw.githubusercontent.com/sagnikc395/tracing-math/main/results/figures/intervention.png)

Decodability does not imply use ([Hewitt & Liang 2019](https://aclanthology.org/D19-1275/); [Belinkov 2022](https://doi.org/10.1162/coli_a_00422)), and steering without a valid readout is unreadable.

## Takeaways

1. Report the decision rule rather than the ranking. Within-trace AUROC 0.968 and exact localization 28.9% come from the same predictions, because AUROC never touches the threshold.
2. Give the nuisance model the same tuning budget. An undertuned baseline doubles the apparent gap.
3. Watch the benchmark bookkeeping. Final-answer correctness lifts a nuisance model past the probe, 0.874 against 0.866, while being unavailable to any online detector.
4. Gate causal claims on whether the assay is valid. Without a readout that separates valid from invalid prefixes, a flat dose-response says nothing.

The probe is a research diagnostic rather than a grader. At the selected threshold it flags 38.8% of correct solutions, with correct rejection ranging from 0.463 on OlympiadBench to 0.786 on GSM8K, which is nowhere near good enough to put in front of a student.

## Limitations

One 1.5B model, one frozen split, one seed. `invalid_so_far` rewards accumulated evidence. There are prompt, step, generator, and length shortcuts available to the probe. 40 traces were excluded for context length, the transition analysis reuses placebos, and the readout is single-boundary, single-layer, single-token. All post-hoc intervals describe resampling inside a frozen pipeline rather than a fresh split.

## Reproducing it

Extraction needs one A100-class GPU. Every analysis runs on CPU from frozen artifacts.

```bash
uv sync --extra dev
uv run math-error --config configs/project.yaml validate-config
uv run math-error --config configs/project.yaml run-all
uv run math-error --config configs/project.yaml analyze
uv run math-error --config configs/project.yaml fit-conditional
uv run math-error --config configs/project.yaml fit-contextual-baseline
```

The primary GPU workflow and the extended analyses are in `REPORT.md` §8. The frozen primary config is `artifacts/qwen2.5-math-1.5b/experiment_config.yaml` (dataset fingerprint `447f0a…9784a`, dtype `bfloat16`, batch sizes 16/8), which is not the checked-in `configs/project.yaml`.

## Artifact map

Every claim traces to `artifacts/qwen2.5-math-1.5b/` (`experiment_config.yaml`, `extraction_identity.json`, `probes/layer_metrics.csv`, `probes/test_predictions.csv`, `probes/controls.csv`, `probes/domain_transfer.csv`, `interventions/behavioral_verdict.json`, `interventions/summary.csv`), `artifacts/experiment2_cpu/`, `artifacts/experiment3_extended/`, and `results/figures/` (`gap.png`, `intervention.png`, `method_and_trajectory.png`, `predictive_results.png`, `transfer_and_causal.png`). `REPORT.md` §9 has the full map.

ref: [tracing-math](https://github.com/sagnikc395/tracing-math)
