---
title: "Does Showing Your Work Help LLMs Learn Tools? A Continual Learning Experiment"
date: 2026-05-10
venue: CS590NN, UMass Amherst
lead: Two QLoRA trainings of Llama 3.1 8B Instruct on API-Bank, one on stripped next-call prompts and one on the full call-and-response trajectory, evaluated as four sequential domains so that what the model keeps is measured alongside what it learns.
topics: [nlp, llm, continual-learning, tool-use, qlora, fine-tuning, agents]
---

A question bothered me through most of this semester: when we train a language model to use APIs, does it matter whether we show it the full back-and-forth of a tool interaction, or only the final call?

It sounds like a detail of data formatting, and it touches something about how LLMs learn. Most training data shows finished products: polished answers, complete code, final outputs. The messy intermediate process that produced the answer is usually thrown away. It is a bit like learning chess from final board states and never the moves that got there.

For this project, done with Vishnu Vardhan Reddy B and Soumik Bhatta for CS 590NN at UMass Amherst, we tried to get a concrete handle on that using tool-use data, where the intermediate process is actually available and structured.

Link to the paper: [Paper](https://arxiv.org/abs/2605.09734)

## The setup

Tool-use examples from API-Bank have a natural trajectory structure: a user request, an API call, the API response, the next action. That action-observation sequence is exactly what normal training data strips out.

We compared two training conditions on Llama 3.1 8B Instruct fine-tuned with QLoRA:

- Condition A, stripped context: remove the previous API request and response lines from the prompt. Train only on next-API-call prediction given the user request and current context.
- Condition B, trajectory context: keep everything, including prior API calls and their responses, in the prompt. Same task, more context.

To make it harder, we used continual learning as the evaluation framework. Instead of training on one API domain, we split API-Bank into four sequential domain blocks (D1 through D4) and trained on them one after another, evaluating on every block seen so far after each one. Catastrophic forgetting is common in sequential fine-tuning, and we wanted to see whether the supervision format itself changed how the model adapted and retained.

Everything else was held constant: same base model, same QLoRA hyperparameters (rank 32, alpha 64, 4-bit NF4 quantization), same seed, same evaluation code.

## What we found

The clearest result came from the full held-out generation evaluation after training through all four blocks:

| Condition             | Exact Full-Call Accuracy | API-Name Accuracy |
| --------------------- | ------------------------ | ----------------- |
| A: Stripped context   | 39.2%                    | 66.6%             |
| B: Trajectory context | 56.9%                    | 74.3%             |

A 17.7 point gap on exact full-call accuracy, and B scored higher on every individual domain block rather than only on average.

The error breakdown is where it gets interesting. At the final stage, Condition A made 102 wrong-API errors, picking the entirely wrong tool. Condition B made 12. Keeping the trajectory context dramatically improved tool selection.

Condition B also produced more malformed or unparseable calls, 101 against 45 for A. The full action-observation history helped the model work out *what* to call, while the longer prompts made it harder to emit a perfectly formatted call. Our parser is strict: a call with the right API name and nearly-correct parameters still counts as a failure if the string does not match exactly.

On the continual learning side, the sampled evaluation during training gave B higher forward transfer (33.3 against 22.9) and higher final average accuracy (53.9 against 38.3), along with more negative backward transfer (-13.5 against -10.4). Neither condition escaped forgetting, which is expected for sequential fine-tuning without replay, but B generally ended up in a better place.

## Why trajectory context helps

The intuition is that an action-observation sequence tells the model more about what the task requires. Seeing "the previous call returned X, and now I need to do Y" gives a richer picture of the workflow than seeing only the final request for Y. It helps most for picking the right tool, because the prior context constrains which APIs are plausible next steps.

This lines up with process supervision work in reasoning (Lightman et al., "Let's Verify Step by Step"), which found that step-level supervision can beat final-answer supervision on math. Our setup differs, since API traces are external interaction records rather than human reasoning traces, but the hypothesis underneath is the same: intermediate steps carry information that final outputs lose.

## What we can't conclude

Condition B uses 25.1% more training tokens (2.32M against 1.86M) because trajectory prompts are longer, and more data can help even when the extra content does not causally matter. We ran one seed, so there are no confidence intervals. API-Bank traces are structured and partly synthetic, which makes them a cleaner testbed than real tool-use data and also limits how far the result generalizes.

The honest summary is that trajectory context is associated with better performance in this setup, and we cannot isolate whether the *content* of the trajectory or simply the *additional tokens* explain the gap.

## What's next

The most important follow-up is token-matched training: pad or truncate Condition A's inputs so both conditions see the same number of tokens. If B still wins, the trajectory content is doing real work. Multiple seeds would let us report confidence intervals and see whether the effect is stable.

After that, longer task streams, semantic parameter scoring so a nearly-correct call is not a total failure, and testing whether replay or retrieval methods interact differently with the two supervision formats.

For now the experiment supports a hypothesis worth taking seriously: when training LLMs to use tools, showing the model what already happened appears to help it learn which tool to reach for, over and above telling it what needs to happen next.

---

_This project was done with Vishnu Vardhan Reddy B and Soumik Bhatta for CS 590NN at UMass Amherst. Vishnu built the data preprocessing and evaluation pipeline, I handled the training notebook and continual-learning metrics, and Soumik did the error analysis and figures._
