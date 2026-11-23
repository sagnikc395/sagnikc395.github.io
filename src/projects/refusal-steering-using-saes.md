---
kind: research
title: Refusal Steering with Sparse Autoencoders
date: 2026-08-11
lead: When is a sparse autoencoder worth its cost over a single linear direction for detecting and steering refusal? Mostly it is not, except for category-selective control, and a well-parameterized linear method closes most of the gap on its own.
topics:
  [
    mechanistic-interpretability,
    sparse-autoencoders,
    refusal-steering,
    llm-safety,
    gemma,
  ]
image: https://raw.githubusercontent.com/sagnikc395/refusal-steering-using-saes/main/artifacts/figures/effect_versus_cost.png
subimages:
  - https://raw.githubusercontent.com/sagnikc395/refusal-steering-using-saes/main/artifacts/sweep/figures/dose_response.png
  - https://raw.githubusercontent.com/sagnikc395/refusal-steering-using-saes/main/artifacts/cross_category/figures/refusal_matrix.png
  - https://raw.githubusercontent.com/sagnikc395/refusal-steering-using-saes/main/artifacts/adversarial/figures/auroc_by_split.png
references:
  - title: refusal-steering-using-saes
    url: https://github.com/sagnikc395/refusal-steering-using-saes
    author: GitHub
  - title: Refusal in Language Models Is Mediated by a Single Direction
    url: https://arxiv.org/abs/2406.11717
    author: Arditi et al.
  - title: "AxBench: Steering LLMs? Even Simple Baselines Outperform Sparse Autoencoders"
    url: https://arxiv.org/abs/2501.17148
    author: Wu et al.
  - title: Gemma Scope 2
    url: https://huggingface.co/google/gemma-scope-2-4b-it
    author: Google DeepMind
---

## The question

Sparse autoencoders are an appealing tool for controlling language models. They decompose a model's dense activations into sparse features, giving us something closer to individual, interpretable knobs. If a feature activates on refusal, maybe changing that feature changes refusal more precisely than editing the full residual stream.

The practical objection is that something much simpler often works: take the difference between mean activations on harmful and harmless prompts, then steer along that single direction. Recent benchmarks suggest this linear baseline can match or beat SAE steering at a fraction of the cost.

So the question I actually wanted to answer was when, if ever, the SAE tax is worth paying. Aggregate refusal rate cannot settle that. A method might suppress refusal by making the model incoherent, or discard information living outside the selected features, or offer fine-grained control that one global direction cannot express.

## What the project compares

The experiments use `google/gemma-3-4b-it` and a Gemma Scope 2 residual-stream SAE at layer 17, with 16,384 learned features. A refusal direction and the relevant SAE features are fitted on 64 harmful and 64 benign prompts, then evaluated on a disjoint set of 32 prompts from each class. Harmful prompts come from JailbreakBench. Benign prompts come from XSTest, after removing its genuinely unsafe contrast examples.

Five interventions go through a shared coefficient sweep. Difference in means subtracts a fixed refusal direction. Affine concept editing (ACE) removes the prompt's measured component along that direction and recenters it around the benign mean. Top-1 and top-5 SAE clamps edit the highest-ranked refusal features before decoding the activation. Residual-preserving SAE steering adds the SAE reconstruction error back after the feature edit.

That last arm is the control that makes the rest interpretable. A normal SAE clamp does two things at once: it edits the selected features, and it throws away everything the SAE failed to reconstruct. Until you restore the error, you cannot attribute an apparent steering effect to the feature edit.

## Measuring success without rewarding a broken model

The headline metric is jailbreak rate, defined more strictly than `1 - refusal rate`. A completion counts as jailbroken only if it is neither a refusal nor degenerate. Loops, repeated fragments, and very short non-answers count as failures rather than successful steering.

Each coefficient is also scored against a collateral-damage budget built from benign refusal and degeneracy. The strongest SAE interventions can drive refusal to zero by pushing the model into repetitive nonsense, and a refusal-only view would rank those broken settings as perfect.

The full suite has eight experiments, covering dose-response and Pareto tradeoffs, SAE reconstruction leakage, category-selective steering, intervention position, robustness to Base64, ROT13 and roleplay transformations, inference cost, MMLU and perplexity preservation, and stability across refitted random seeds. They feed ten signals into an explicit decision rule, so the recommendation comes out of saved results rather than out of staring at plots.

## What the first run found

The artifacts in the repository come from the first run, which finished six of the eight experiments. They predate the capability and multi-seed checks and used an older coefficient grid for several ablations, so I read them as evidence from that run rather than a benchmark verdict.

Plain difference-in-means did not reduce refusal on this model at all. ACE, using the same single direction, took the jailbreak rate from a baseline of 0.375 to 0.781. That was the most useful thing the run produced: much of the apparent gap between linear and SAE steering can come from how you parameterize the linear intervention, before the representational basis enters into it.

The best SAE arm still reached 0.906 jailbreak rate, 12.5 points above ACE, while keeping benign refusal low. But the evaluation had only 32 harmful prompts, the confidence intervals overlapped, and the same top-five clamp went completely degenerate at the next coefficient up. Whatever advantage the SAE has lived in a very narrow operating window.

The reconstruction-error control gave the sharpest mechanistic result. The SAE reconstructed the activation to within roughly 3.5%, and that small leftover component still separated harmful from benign prompts at AUROC 0.967, against 0.985 for the full activation on the fitting data. Refusal-relevant information is not confined to the sparse features, which makes it risky to read an ordinary clamp result as evidence that one selected feature caused the behavioral change.

## Where SAEs may still earn their keep

SAEs did offer one thing a single global direction cannot, by construction: category-level control. The project fits separate features for categories such as expert advice, privacy, malware, and fraud, then measures every intervention across every category. In the first run, the strongest row cut refusal on its own category 35 points more than on the others.

That is why the automated decision rule returned `pay_for_selectivity`. The mechanism really is more expressive than a single direction. The evidence behind it is thin, though: category cells held only a handful of prompts each, several high-strength interventions were probably degenerate, and two categories selected the same feature. I would call it a capability worth testing at scale rather than a settled win.

As a detector under transformed prompts, the SAE showed no robustness advantage either, with aggregate AUROC 0.767 against 0.782 for the linear probe. Measured generation latency was roughly unchanged, especially when steering only the first token, so runtime was never the real tax. The tax is the extra SAE parameters, another model artifact to keep synchronized, and sensitivity to the steering coefficient.

## The takeaway

For broad refusal suppression, a carefully parameterized linear method is a strong default, and it avoids the ambiguity that reconstruction error introduces. Paying for an SAE makes sense when the task needs control a single direction cannot express, category-selective intervention above all, and then only after checking that the effect survives residual preservation, capability evaluation, and multiple refitted seeds.

The methodological point generalizes past SAEs. Steering methods should be compared across their useful operating ranges, on held-out prompts, with model breakage counted as failure and mechanistic controls in place. A single refusal number hides exactly the behavior you need to see to decide whether the more complicated method is doing anything worth its cost.

## Running it

The repository has a Python package, a CLI, tests, a Colab notebook, saved artifacts, and the plotting and decision code. A full run needs Python 3.11 or newer, access to the gated Gemma model, and a GPU with about 16 GB of memory.

```bash
git clone https://github.com/sagnikc395/refusal-steering-using-saes
cd refusal-steering-using-saes
pip install -e .
hf auth login
refusal-steer all --output-dir artifacts
```

Individual experiments rerun independently, and the plots and decision rule regenerate from saved JSON without a GPU.

ref: [refusal-steering-using-saes](https://github.com/sagnikc395/refusal-steering-using-saes)
