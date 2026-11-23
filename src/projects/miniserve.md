---
kind: engineering
title: "miniserve — a small vLLM, written to understand the big one"
date: 2026-10-25
lead: "An LLM inference server built from scratch in Python, with a paged KV cache and prefix caching, continuous batching with chunked prefill, and an SDPA attention backend that runs on Apple Metal. It benchmarks itself against static batching, so the scheduler's wins are measured rather than assumed."
topics: [python, inference, paged-attention, kv-cache, scheduling, metal, vllm]
image:
subimages:
references:
  - title: miniserve
    url: https://github.com/sagnikc395/miniserve
    author: Sagnik Chatterjee
---

## Why I built this

I could describe what paged attention does and could not have told you what breaks without it. The gap between reading about an inference server and having written one is where all the interesting details live, so I wrote a small vLLM to find them.

The pieces that matter are a paged KV cache with prefix caching, continuous batching with chunked prefill, and SDPA for attention. Flash Attention is CUDA-dependent, and I wanted this to run on a Mac, so SDPA is the default and `flash_attn` falls back to it.

## Using it

Everything goes through one CLI, and the repository runs without installing itself. `uv sync` only pulls third-party dependencies, and the tests and demos import straight out of the tree.

```bash
uv venv                  # create the virtual env
uv sync                  # install dependencies
uv run main.py --help    # serve | generate | bench | attn-demo | kv-demo
```

`serve` is an OpenAI-compatible HTTP server:

```bash
uv run main.py serve --model Qwen/Qwen3-0.6B --port 8000
```

```bash
curl localhost:8000/v1/chat/completions -H 'content-type: application/json' -d '{
  "model": "Qwen/Qwen3-0.6B",
  "messages": [{"role": "user", "content": "explain paged attention"}],
  "max_tokens": 128,
  "stream": true
}'
```

It also serves `/v1/completions`, `/v1/models`, `/health` and `/stats`, with `/metrics` exposing the same counters to Prometheus. `generate` runs a single prompt with no server at all, which is what I used most while debugging.

## The flags that actually matter

`serve`, `generate` and `bench` share the engine flags. Three of them are the scheduler:

| flag | default | what it does |
| --- | --- | --- |
| `--model` | `Qwen/Qwen3-0.6B` | HF model id or a local checkpoint directory (`MINISERVE_MODEL`) |
| `--device` | `auto` | `auto` picks mps, then cuda, then cpu |
| `--dtype` | `auto` | fp16 on mps, bf16 on cuda, fp32 on cpu |
| `--max-model-len` | `4096` | longest prompt + output, in tokens |
| `--max-num-seqs` | `16` | requests the scheduler keeps running at once |
| `--max-num-batched-tokens` | `1024` | per-step token budget that drives chunked prefill |
| `--gpu-memory-utilization` | `0.60` | share of device memory the KV cache may take |
| `--attention-backend` | `auto` | `sdpa`, `torch` (reference), or `flash_attn` (falls back to sdpa) |
| `--block-size` | `16` | tokens per KV page |
| `--prefix-caching / --no-prefix-caching` | on | reuse pages across requests sharing a prefix |
| `--cuda-graphs / --no-cuda-graphs` | off | CUDA only, ignored elsewhere |

`--max-num-batched-tokens` is the one I spent the most time on. It sets the per-step token budget, which is what makes chunked prefill possible: a long prompt gets broken across steps instead of monopolizing one, so decoding requests already in flight keep making progress.

## Measuring instead of assuming

`bench` runs the same prompt set three ways and prints one table: miniserve with prefix caching, miniserve without it, and optionally Hugging Face `generate` as a static-batching baseline. Each arm loads its own engine and does a throwaway warm-up request, so lazy kernel compilation is not counted, then measures from the moment requests are submitted.

```bash
# default: 16 prompts, 64 new tokens each, both miniserve arms
uv run main.py bench

# add the Hugging Face baseline, and push the engine harder
uv run main.py bench --hf-baseline --num-prompts 64 --max-tokens 128

# small and quick, useful while changing the scheduler
uv run main.py bench --model HuggingFaceTB/SmolLM2-135M-Instruct \
  --num-prompts 8 --max-tokens 16 --max-num-seqs 4 --max-num-batched-tokens 512

# isolate a backend or the paged-cache path
uv run main.py bench --attention-backend torch --device cpu
```

| column | meaning |
| --- | --- |
| `req/s` | finished requests per second of wall clock |
| `out tok/s` | generated tokens per second |
| `tot tok/s` | prompt + generated tokens per second |
| `p50 ttft` | median time to first token (`-` for the HF baseline, which gives no per-token timing) |
| `p50 / p90 lat` | end-to-end latency per request, measured from submission |
| `cached` | share of prompt tokens served from the prefix cache |

The prompt set in `miniserve/benchmarks/prompts.py` is a deterministic mix of short and long instructions behind a shared system prompt, rendered through the model's chat template, so prefix caching has something real to hit rather than a synthetic best case. The baseline also reports `padded_prompt_tokens`, which is the padding waste static batching pays and continuous batching does not. Having that number in the table is what turned "continuous batching is better" into something I could point at.

Two demos exist mostly because I needed them while debugging:

```bash
uv run main.py attn-demo    # compare paged attention backends on a toy pool
uv run main.py kv-demo      # step through the KV cache manager by hand
uv run pytest               # test suite
```

## The terminal client

`tui.py` is a terminal chat client, deliberately kept out of the package. It is a separate process that only speaks HTTP, so the server keeps the model, the KV cache and the device to itself. It streams `/v1/chat/completions` and shows tokens/s, time to first token, and how much of each prompt the prefix cache served, which is the fastest feedback loop I have for whether a scheduler change helped.

```bash
uv run main.py serve --model Qwen/Qwen3-0.6B   # one terminal
uv run tui.py                                  # another terminal

# or let the ui own the server and stop it again on exit
uv run tui.py --spawn --model HuggingFaceTB/SmolLM2-135M-Instruct
uv run tui.py --spawn --serve-args='--device cpu --max-num-seqs 4'
uv run tui.py --base-url http://127.0.0.1:8000 --max-tokens 256 --temperature 0.2
```

With `--spawn` the server runs as a child process, its log goes to `$TMPDIR/miniserve-serve-<pid>.log`, and the UI waits on `/health` while the weights load.

## Watching it run

The monitoring stack is Prometheus, Grafana, Loki and Promtail in Docker, pointed at the server over `host.docker.internal`. A real run on an M-series Mac serving `Qwen/Qwen3-0.6B` through two traffic bursts, with raw SSE, JSON bodies, logs, JSONL timings and screenshots, is in `output/`.

```bash
uv run main.py serve --model Qwen/Qwen3-0.6B --host 0.0.0.0 --port 8000
docker compose -f deploy/docker-compose.yml up -d
```

Seeing the KV cache fill and the batch size move under load is the part that made paged attention stop being a diagram to me.

ref: [miniserve](https://github.com/sagnikc395/miniserve)
