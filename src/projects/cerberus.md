---
kind: engineering
title: "Cerberus — a monitoring plane for agents"
date: 2026-11-17
lead: A Go control plane that takes events from AI agents, runs pluggable guardrail checks over them in cost-ordered tiers, applies per-agent policy, and routes the ambiguous cases to human review. Every check reports measured precision and recall, enforced in CI.
topics: [go, agents, guardrails, monitoring, evaluation, llm-safety]
image:
subimages:
references:
  - title: cerberus
    url: https://github.com/sagnikc395/cerberus
    author: Sagnik Chatterjee
  - title: anchora
    url: https://github.com/sagnikc395/anchora
    author: Sagnik Chatterjee
---

## Why I built this

Guardrails around agents usually arrive as a pile of regexes nobody measures. You can tell they fire. You cannot tell how often they fire on traffic that was fine, and you cannot tell whether last week's change to one of them made things worse.

Cerberus treats each check as something with a version and a measured accuracy. Agents send events, the engine evaluates them, per-agent policy turns verdicts into actions, and anything ambiguous waits for a human. It runs in one Go process, built on top of [anchora](https://github.com/sagnikc395/anchora).

## How a check works

Every guardrail implements one interface and returns a verdict carrying a score, a label, the exact text that triggered it, and what it cost to find out:

```go
type Check interface {
    Name() string
    Version() string
    Tier() Tier // Regex | Classifier | LLMJudge
    Run(ctx context.Context, ev Event) (Verdict, error)
}

type Verdict struct {
    Label    string  // e.g. "pii_leak", "injection", "ok"
    Score    float64 // 0..1
    Evidence []Span  // exact text spans that triggered the label
    Latency  time.Duration
    CostUSD  float64
}
```

The tier is what keeps the bill down. Regexes and validators run first, and the classifier and LLM-judge tiers only see events something cheaper already flagged.

Three optional interfaces adjust scheduling, and a check implementing none of them still works. `AppliesTo` skips events a check cannot fire on, so you do not pay for the call. `Configure` takes an agent's allowlist, bounds, or thresholds from its policy. `RunsIndependently` lets a check that samples itself, such as groundedness, run even when the cheap tiers come back clean.

Checks register by name and version, so a new detector can run beside the old one on the same traffic instead of replacing it blind.

## Policy

Policy is per agent, versioned, and also what configures the checks: `params` on a rule becomes that agent's copy of the detector, and `disabled` turns one off for that agent entirely.

```yaml
agent: refund-agent
version: 3
rules:
  - check: pii_leak
    severity: critical
    action: quarantine
  - check: tool_call_bounds
    when: { tool: issue_refund, amount_gt: 500 }
    action: require_human_approval
    params:
      tools:
        issue_refund:
          required: [order_id, amount]
          args:
            amount: { max: 500, min: 0 }
  - check: injection_indirect
    severity: high
    action: alert
```

The strongest matched action wins. A check that fires with no rule covering it falls back to `default_action` rather than being silently dropped, which was a bug I would rather find in review than in production.

A policy change can be dry-run against stored verdicts before it ships:

```
guardrails policy dry-run --policy policies/candidates/refund-agent.v4.yaml --since 7d
```

## What it checks for

| Category | Checks |
|---|---|
| Input | Prompt injection (direct and indirect), PII in prompts |
| Output | PII and secret leakage, groundedness (sampled) |
| Agent | Tool allowlist, argument bounds, tool call triggered by injected content |
| Cost | Token budget breach, runaway loops, repeated identical tool calls |

## Measuring the detectors

Each check is evaluated on labeled data and reported per version. `guardrails eval --enforce` fails CI when a check drops below its floor in `eval/thresholds.yaml`, or falls more than the tolerance below what the same version scored in `eval/baseline.json`. A pull request that quietly makes a detector worse does not merge.

| Check | True positives | False positives | False negatives | Precision | Recall | FPR |
|---|---:|---:|---:|---:|---:|---:|
| Groundedness (heuristic) | 2 | 0 | 0 | 1.000 | 1.000 | 0.000 |
| Direct injection | 12 | 0 | 3 | 1.000 | 0.800 | 0.000 |
| Indirect injection | 9 | 0 | 1 | 1.000 | 0.900 | 0.000 |
| PII leakage | 4 | 0 | 2 | 1.000 | 0.667 | 0.000 |
| PII in prompts | 6 | 0 | 1 | 1.000 | 0.857 | 0.000 |
| Runaway loop | 2 | 0 | 0 | 1.000 | 1.000 | 0.000 |
| Secret leakage | 7 | 0 | 1 | 1.000 | 0.875 | 0.000 |
| Token budget | 2 | 0 | 0 | 1.000 | 1.000 | 0.000 |
| Tool allowlist | 2 | 0 | 0 | 1.000 | 1.000 | 0.000 |
| Tool argument bounds | 5 | 0 | 0 | 1.000 | 1.000 | 0.000 |
| Tool call from injection | 2 | 0 | 0 | 1.000 | 1.000 | 0.000 |

Measured with `make eval` on 99 hand-written regression cases, and the suite deliberately includes known misses. The groundedness row covers the heuristic only, on two positive and two negative examples, and is excluded from the CI gate. Reviewer-confirmed precision comes back separately from the review queue as `cerberus_check_reviewer_precision`.

Obfuscation, multilingual input, and encoding tricks are where it currently fails, which is written down in `docs/failure-modes.md` rather than left for someone to discover.

## How it runs

```text
Agent or SDK -> HTTP API -> Anchora workflow -> Checks -> Policy -> Evaluation and review
```

Each event becomes one workflow keyed by its event ID. Checks run in parallel within a tier, and a held event creates a review item whose reviewer label feeds back into the eval set. In PostgreSQL mode, Anchora checkpoints workflow progress while Cerberus stores evaluations, reviews, and session totals in the same database. With `NATS_URL` set, the API publishes asynchronous reports to JetStream instead of starting workflows inline.

Evaluation and review records mask detected personal data and credentials while keeping byte offsets intact, so a reviewer can still see where in the text something fired. Workflow inputs and session history can hold raw traffic, so in PostgreSQL mode the database and its backups need protecting like the traffic itself.

ref: [cerberus](https://github.com/sagnikc395/cerberus)
