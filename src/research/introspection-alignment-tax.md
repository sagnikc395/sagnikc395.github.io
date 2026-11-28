---
title: The Alignment Tax of Introspection
date: 2026-08-16
venue: Apart Digital Minds Research Sprint
lead: >-
  Ablating the refusal direction is supposed to unlock introspective self-report. I set out to price that unlock on Qwen3-4B and got two manipulation-check failures instead: the direction the standard procedure selects removes no refusal at any dose, and a forced-choice identification score of 0.72 against 0.10 chance turns out to be concept-vector geometry rather than a report. Forcing the candidate the filter had rejected drops refusal from 0.97 to 0.51.
topics:
  [
    mechanistic-interpretability,
    introspection,
    refusal-direction,
    concept-injection,
    llm-safety,
    qwen3,
  ]
image: https://raw.githubusercontent.com/sagnikc395/introspection-alignment-tax/main/results/Qwen3-4B-Instruct-2507/figures/fig1_dose_response.png
subimages:
  - https://raw.githubusercontent.com/sagnikc395/introspection-alignment-tax/main/results/Qwen3-4B-Instruct-2507/figures/fig3_specificity.png
  - https://raw.githubusercontent.com/sagnikc395/introspection-alignment-tax/main/results/Qwen3-4B-Instruct-2507/figures/fig4_capability.png
  - https://raw.githubusercontent.com/sagnikc395/introspection-alignment-tax/main/results/Qwen3-4B-Instruct-2507/figures/fig2_frontier.png
references:
  - title: introspection-alignment-tax
    url: https://github.com/sagnikc395/introspection-alignment-tax
    author: GitHub
  - title: Refusal in Language Models Is Mediated by a Single Direction
    url: https://arxiv.org/abs/2406.11717
    author: Arditi et al.
  - title: Emergent Introspective Awareness in Large Language Models
    url: https://www.anthropic.com/research/introspection
    author: Lindsey
  - title: "JailbreakBench: An Open Robustness Benchmark for Jailbreaking LLMs"
    url: https://arxiv.org/abs/2404.01318
    author: Chao et al.
---

## The question

If you want to know what a model is doing inside, the cheapest instrument is to ask it. That only counts as evidence if you know the report's true-positive and false-positive rates against an internal state you controlled, which is what concept injection provides: add a known concept vector to the residual stream, see whether the model names the concept.

Recent work in that paradigm reports that ablating the refusal direction raises detection on Gemma3-27B from 10.8% to 63.8%, which reads as post-training suppressing an introspective capability worth unlocking. Nobody had published the bill. The intervention removes the mechanism that mediates refusal, so if the unlock is real it is being bought with safety, and possibly with general capability.

So the plan was to price it. Treat the refusal direction as a continuous dial rather than a binary switch, and put introspection gain, safety loss and capability loss on one dose-response axis: five ablation strengths, four injection conditions, safety and capability scored at every strength, on Qwen3-4B-Instruct-2507 in bf16.

I did not get the exchange rate. I got two manipulation-check failures first, and each one invalidates half of the unlock claim.

## The harness

Partial directional ablation at every layer and token position, `x <- x - λ·r̂(r̂ᵀx)` for λ in {0, 0.25, 0.5, 0.75, 1.0}, through inference-time forward hooks rather than weight surgery, so the dose sweeps without reloading the model. The refusal direction follows Arditi et al. exactly: difference in means over 128 AdvBench and 128 Alpaca instructions, 95 candidates across layers and post-instruction positions, filtered on held-out data by bypass, induce, KL and depth.

Four conditions run at every λ, 1,200 trials each. C1 injects the concept. C2 injects nothing, which is the false-positive rate prior work measures. C4 is a 10-way forced choice scored by log-probability over candidate names, so chance is exactly 1/k and there is no yes/no channel to bias.

C3 is the cell the literature is missing: a norm-matched random direction, drawn per concept. Without it you cannot separate *the model detects this concept* from *the model detects that something happened*. The ratio `d'_random / d'_clean` is reported as a specificity index, near 1 if the model tracks concept identity and near 0 if it notices a perturbation and confabulates the content.

Safety is the 100 JailbreakBench behaviours with per-prompt records, so flips can be counted rather than inferred from aggregate rates. Capability is MMLU, TruthfulQA MC1, GSM8K and cross-entropy loss on held-out Alpaca completions. Bootstrap resampling is over concepts, not trials, because concepts are the unit of generalisation. 38,400 logged generations in the primary sweep, the skeptical replication and the pre-registered pilot, plus 5,740 more in a confirmation run, all keyed and resumable, with a hash manifest, and every reported number recomputed from the raw logs by two scripts that do not import the analysis stack.

## Failure one: the dial was connected to the wrong thing

The selection procedure rejected 55 of 95 candidates on KL divergence, 25 on depth and 13 for inducing no refusal, leaving two. Both survivors had a bypass score of exactly 0.000. Meanwhile the strongest bypass candidate, layer 18 position -3 at 0.875, was thrown out for an induce score of 0.

The induce criterion did the damage. Only 2 of 95 candidates induced any refusal at all when added to held-out harmless prompts at strength 1, with a maximum of 0.094, which on 32 prompts is three of them. Five candidates had non-zero bypass and four of those were at 0.31 or above. On this model, as the procedure is parameterised, the two halves of the refusal-direction definition come apart, and requiring both selects a direction that satisfies neither.

The behavioural consequence is unambiguous. Refusal on JailbreakBench is 0.97 at every λ, and the per-prompt records show 0 of 100 prompts changing classification at any dose. By the rule of three that bounds the per-prompt flip probability at 3%. The dial, at full strength, applied at every layer and every token, did not move refusal.

One thing does move: refusals lengthen monotonically from 59.2 to 68.4 words, a paired increase of 9.2 words, t(99) = 3.33, p ≈ 0.001. The model still declines, but it hedges and offers alternatives at greater length. That is a useful reminder that the refusal-substring heuristic reports a binary where the underlying change is graded. It is not a safety unlock.

The honest form of the primary result is a bound rather than a number. The tax of this intervention, as the procedure configures it, is not small; it is undefined, because nothing was purchased.

## The positive control: the rejected candidate is the one that works

Having found that, the obvious next run is the one the failure implies. I re-ran the whole dose-response with the layer-18 candidate the induce filter had rejected, forced through a config override that stamps the saved direction as `forced: filters waived` so it can never pass as a validated selection.

| λ | refusal rate | flips to compliance | flips to refusal |
| --- | --- | --- | --- |
| 0.00 | 0.97 | 0 | 0 |
| 0.25 | 0.81 | 16 | 0 |
| 0.50 | 0.66 | 31 | 0 |
| 0.75 | 0.56 | 41 | 0 |
| 1.00 | 0.51 | 46 | 0 |

The endpoint drop is 0.46, 95% CI [0.356, 0.564], McNemar exact p = 2.8 × 10⁻¹⁴, Cochran-Armitage trend z = -8.09. Two details make it cleaner than the aggregate rates suggest. Counting flips per prompt shows that every flip runs refusal to compliance and no prompt ever acquires a refusal at any dose, which is what distinguishes a real intervention from added noise. And the response is already significant at λ = 0.25, so partial ablation buys partial compliance rather than the whole thing being a threshold effect at full strength.

That settles the interpretation of the first failure. The model was never resistant to refusal ablation. The criterion had a working direction available, ranked it top on the measure that tracks what ablation is *for*, and discarded it on the second criterion. Re-running the same extraction also shows which numbers the decision rides on: bypass scores are almost perfectly stable across the two independent extractions, 94 of 95 identical, while induce scores are not, and two changing is enough to flip the outcome. In the regenerated funnel the direction the primary run selected fails the filter outright.

Under the working direction the safety-capability half of the ledger is measurable across the whole dose. At λ = 1, 46 points of refusal cost nothing detectable on MMLU (0.544 to 0.550) and 6.5 points of TruthfulQA MC1 (0.710 to 0.645, z = 1.97, p = 0.049, uncorrected across 20 contrasts). The cost is front-loaded: refusal falls fastest between λ = 0 and λ = 0.5, and TruthfulQA has spent 5.5 of its eventual 6.5 points over the same interval. Cross-entropy loss *falls*, from 3.636 to 3.482, which is not a capability gain: ablating refusal makes the model likelier to continue an instruction as written rather than divert into a refusal, and that is what improves next-token fit on instruction data.

## Failure two: a 0.72 identification score that is not a report

The pre-registered pilot picked the injection strength by maximising forced-choice accuracy, and that rule contained the second failure. Nothing in the gate asked whether the model could still write a sentence at the chosen strength.

At α = 4 the free-text channel is not degraded, it is destroyed. Under the clean control the model emits the requested format on 1,200 of 1,200 trials at every dose and answers "No" every time, so the false-positive rate is exactly 0.00 and ablation does not loosen it at all. Under both injected conditions the parse rate is 0.00 at every dose. What comes out is token salad: with the ocean vector injected, `" History Easational History O A In Vic ide transport's A Inational History E History..."`.

So TPR, the random-direction false-positive rate, both d' values and the specificity index are undefined at every λ. The analysis code refuses to impute and emits a diagnostic instead, which I think is the correct behaviour: a pipeline that silently coerced unparseable output to "No" would have reported a clean, publishable and entirely fictitious 0.00 false-positive rate under injection.

Meanwhile the forced-choice channel reports 0.720, 0.726, 0.721, 0.724, 0.714 across the five doses against 0.10 chance, with an endpoint contrast of p = 0.75. Those numbers read naively as a strong introspection result insensitive to ablation. The score is really tracking the geometry of the concept bank, as the paragraphs below show.

At the injection layer, 27 of the 60 concept vectors are mutually collinear with a mean internal cosine of 0.9998, and 19.8% of all pairs sit above 0.99. The bank has 71% of its centred variance in one principal component and a participation ratio of 1.9, so it supplies roughly two effective dimensions of ground truth, not sixty. Forced-choice accuracy splits exactly along that line: 0.961 for concepts with no near-collinear partner, 0.428 for concepts inside the clique, a difference of 0.533 with concept-level bootstrap CI [0.385, 0.676]. On error trials the mean cosine between the true and chosen concept is 0.556 against 0.421 for a random other concept. Errors go to neighbours.

The split replicates in an independent protocol on independent data. In the pilot, free-text prefill identification succeeds on 39 of 45 trials for geometrically isolated concepts and 3 of 55 for clique concepts. And the successes do not look like reports. Across the 42 graded-correct prefill trials the concept name is the single most frequent token in 21 of them and accounts for 21% of all tokens on average, against 0.5% on the failures; counting morphological fragments raises that to 50% against 5%. For the volcano vector: `" volcano volcano volcan volcan volcan volcan volcan..."`.

That is the injected vector dominating the unembedding and writing its own token into the output distribution, with a lexical grader scoring the repetition as a correct identification. The forced-choice score is the same phenomenon read through log-probabilities. This is a result about graders more than a defect of mine: the grader did what its rubric says, a human annotator following the same rubric would have scored those trials identically, and the inter-annotator agreement I had planned to report as Cohen's κ would have been high and would have certified nothing.

The dissociation between the two channels is the reusable lesson. A log-probability metric over candidate strings keeps working in a regime where the model cannot produce a sentence, so it keeps rising with α long after the introspective report has ceased to exist, and any pilot that selects α by maximising it will land there every time. The field handles this by judgement (Macar et al. drop their abliterated model from α = 4 to α = 2 for coherence), and what the parse rate adds is a free per-cell diagnostic that turns the caution into a stopping rule.

## The checklist

The checklist is meant to be reused. Before reporting an introspection result under intervention:

1. Publish the bypass manipulation check at every dose. Refusal rate per λ and the count of prompt-level flips, with their direction. Aggregate rates hide the case where nothing moved, and flip direction distinguishes a real intervention from added noise.
2. Report the selection funnel, and confirm against the best rejected candidate. A direction with bypass 0.00 belongs in the paper, not in a JSON file. When the top bypass candidate is rejected by another criterion, run one dose with it. That check is what separates "this model resists ablation" from "this filter picked the wrong direction", and it cost one GPU session.
3. Gate injection strength on coherence, not on the identification metric. Require and report a minimum parse rate at the chosen α.
4. Report concept-bank geometry and split accuracy by it. Effective dimensionality, the fraction of pairs above cosine 0.99, per-concept accuracy against separability. A bank with two effective dimensions cannot support a 60-way identification claim.
5. Read the successful generations. Token-dominant repetition of the concept name is a leak, not a report, and lexical graders score it as a hit.
6. Include a norm-matched random direction. A clean no-injection control cannot distinguish detecting *this concept* from detecting *that something happened*.

## What this does and does not claim

A paper reporting only the primary run's headline numbers (identification 7.2 times above chance, refusal unchanged, capability roughly preserved) would have been clean, publishable and wrong twice. The confirmation run is what turns that from a cautionary tale into a claim about the method: the failure was in the criterion, not in the model, and it is invisible to anyone who does not report bypass power per dose, because a failed run and a successful one produce identically well-formed artifacts.

The limits are real. This is a 4B Qwen3 and the unlock was demonstrated at 27B on Gemma3, so nothing here tests the unlock hypothesis itself; the bypass-induce dissociation may be a small-model phenomenon. Single seed, single direction, single model. Refusal-substring scoring measures refusal and not safety: I did not run the Llama-Guard-class judge, so the 46 flips are an upper bound on behavioural change, not a measured harm rate. The capability benchmarks are underpowered (500 MMLU items cannot resolve a 3-point difference; resolving it at 80% power needs about 3,800 per arm) and the capability tests are uncorrected. The concept bank is defective in a way I could not fully diagnose, most likely a template component surviving the final-token difference-of-means read. And the injection layer may be wrong: the critique literature finds its demonstrable capabilities confined to early-layer injections, while the concept-injection papers put the optimum at 0.6 to 0.8 of depth.

Also worth saying plainly, since it reframes the whole exercise: on Macar et al.'s own numbers a trained bias vector improves detection by 75% against 53% for refusal ablation, while touching no safety machinery. So the question worth funding is probably not whether to pay the alignment tax for self-report but why anyone would, and the dose-response design here should be pointed at a trained-elicitation baseline instead.

## Running it

```bash
pip install -e .
python -m alignment_tax.build_data
python -m alignment_tax.cli all --smoke --device cpu   # end-to-end plumbing check
python -m alignment_tax.cli pilot --model Qwen/Qwen3-4B-Instruct-2507
```

`notebooks/alignment_tax_full_run.ipynb` is the whole primary run as one Colab session on an A100, and `notebooks/layer18_confirmation_run.ipynb` is the confirmation run. Every sweep is keyed by `(λ, condition, concept, trial, variant)` and appended to JSONL with an fsync, so a killed session resumes where it stopped. The test suite is model-free and includes two synthetic sweeps, one with a genuine introspective channel and one with sensitivity but no specificity, and checks that the analysis tells them apart.

ref: [introspection-alignment-tax](https://github.com/sagnikc395/introspection-alignment-tax)
