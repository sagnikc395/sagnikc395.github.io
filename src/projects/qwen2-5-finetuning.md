---
kind: engineering
title: Fine-Tuning Qwen2.5 with LoRA and Unsloth
date: 2026-07-30
lead: A small end-to-end fine-tuning pipeline for a 4-bit Qwen2.5 chat model, written to find out what each part of LoRA training actually does.
topics: [llm, fine-tuning, qwen, lora, unsloth, huggingface]
image:
subimages:
references:
  - title: qwen2.5-finetuning
    url: https://github.com/sagnikc395/qwen2.5-finetuning
    author: Sagnik Chatterjee
  - title: "LoRA: Low-Rank Adaptation of Large Language Models"
    url: https://arxiv.org/abs/2106.09685
    author: Hu et al.
  - title: "QLoRA: Efficient Finetuning of Quantized LLMs"
    url: https://arxiv.org/abs/2305.14314
    author: Dettmers et al.
  - title: Qwen2.5-0.5B-Instruct model card
    url: https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct
    author: Qwen
  - title: Unsloth documentation
    url: https://docs.unsloth.ai/
    author: Unsloth
  - title: SFT Trainer documentation
    url: https://huggingface.co/docs/trl/sft_trainer
    author: Hugging Face TRL
  - title: bitsandbytes quantization documentation
    url: https://huggingface.co/docs/transformers/quantization/bitsandbytes
    author: Hugging Face Transformers
---

## Why I built this

Fine-tuning a language model looks deceptively simple in a notebook. Load a model, create a trainer, call `train()`, wait for a loss value. That is enough to get something running, and it hides most of the decisions that make the process work.

I wanted a small experiment where I could inspect every stage, see what LoRA actually changes, and follow the data from a Python dictionary all the way to a generated response.

What came out is a 20-step supervised fine-tuning pipeline around Qwen2.5-0.5B-Instruct, Unsloth, Hugging Face, TRL, and bitsandbytes, light enough to run in Colab.

## Starting with a quantized model

The base model is `Qwen2.5-0.5B-Instruct`, loaded in 4-bit precision through Unsloth. Quantization cuts the memory needed to hold the model, which is what makes this kind of experiment possible on limited hardware.

I added a check that walks the model looking for bitsandbytes `Linear4bit` layers. Small thing, but it catches an easy mistake: asking for a quantized model and then assuming the library gave you one. The pipeline also counts parameters and makes sure the tokenizer has a padding token, falling back to the end-of-sequence token when it does not.

Those checks made the setup feel less like magic. Before training anything I could see what had loaded and whether the tokenizer was ready for batching.

## Adapting attention with LoRA

Updating every weight would be wasteful for an experiment this size, so I attach LoRA adapters to the query, key, value, and output projections in the attention layers: `q_proj`, `k_proj`, `v_proj`, `o_proj`.

LoRA keeps the quantized base model frozen and learns a much smaller set of low-rank matrices. Here the adapters use rank 8 and alpha 16. I count trainable parameters after attaching them and compare against the total, because seeing that fraction is what makes the point of LoRA concrete: a small portion of the model is all that gets updated.

## Preparing the training data

To keep the mechanics visible, the project uses a tiny hand-written instruction dataset. Each example has an instruction and a response, converted into one consistent text format:

```text
### Instruction:
What is the capital of China?

### Response:
Beijing
```

The formatted strings go into a Hugging Face `Dataset`. I also tokenize one example and count its tokens before training, because sequence length decides how much of each example the model can actually see.

The dataset is far too small to produce a useful model. Its job is to make the path through the training stack easy to inspect and debug.

## Running supervised fine-tuning

Training runs through TRL's `SFTTrainer`, with batch size one, a learning rate of `2e-4`, an 8-bit AdamW optimizer, and five optimization steps. It picks BF16 when the GPU supports it and FP16 otherwise.

I disable checkpoint saving and multiprocessing for this short run, which avoids pointless serialization and worker-process trouble in a notebook. A longer job would want both back.

The trainer returns the final loss as a plain Python float. The part that mattered more to me is that model loading, adapter setup, dataset construction, trainer creation, and training each live in their own function, so one can be swapped without rewriting the rest.

## Generating with the tuned model

After training, the model switches into Unsloth's inference mode. A user instruction is formatted with Qwen's chat template, tokenized, and passed to greedy generation.

One detail I wanted right was decoding only the new tokens. The raw output contains the prompt and the continuation together, so the code records the prompt length and slices it off before decoding, leaving the assistant's reply on its own.

The scaffold ends with a few basic checks: the model has parameters, LoRA introduced a nonzero but small trainable subset, the loss is valid, and generation produced a nonempty string.

## What I learned

Five training steps taught me nothing. Turning a familiar recipe into components I could reason about taught me a fair amount.

Quantization and LoRA solve different problems: quantization makes the frozen backbone cheaper to store and run, LoRA limits how many parameters training has to update. The tokenizer and prompt template matter as much as the trainer, since the model only ever learns from the exact token sequence it receives. Inference needs its own preparation too, even when it happens seconds after training.

Mostly I came away with a better mental model of parameter-efficient fine-tuning as a chain of small, checkable choices rather than a single library call.

## Limitations and next steps

This is a learning pipeline with three examples and a five-step training run. There is no evaluation set, no multiple seeds, no checkpoint comparison, and no measurement of generalization. The generated response proves only that the whole path works.

The next version would use a real instruction dataset, separate training and validation splits, and a comparison against the untouched base model. I would track validation loss and task-level accuracy, then test different LoRA ranks and target modules, which would turn an implementation exercise into an actual experiment.

ref: [qwen2.5-finetuning](https://github.com/sagnikc395/qwen2.5-finetuning)
