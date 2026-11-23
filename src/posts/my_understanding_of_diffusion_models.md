---
title: My Teeny Tiny Understanding of Diffusion Models
date: 2026-03-10
image:
---

_(I wrote this after re-reading my course notes and the sources behind them. It helped the ideas stick far better than exam prep alone did.)_

# From noise to cats: normalizing flows and diffusion models

You can start with pure noise, a cloud of random numbers drawn from a standard Gaussian, and by applying the right transformation produce a photorealistic image of a cat. Or a sandwich at a bowling alley. Or anything else you can describe. That still strikes me as a strange thing to be true.

The two dominant mathematical frameworks for doing it are normalizing flows and diffusion models. They take very different roads to the same destination. One is built on mathematical precision; the other is, in the words of a professor I once had, _"incredibly appealing"_, both as an idea and as a method that works spectacularly well in practice.

This post covers both, builds up the core mathematics, and tries to connect it to intuition throughout. Some probability and calculus will get you through it. Linear algebra helps.

## What does it mean to model a distribution?

Suppose you have thousands of photographs of cats and you want a model that "understands" this distribution. Understanding means two things here:

1. Generate: produce new, realistic-looking cat images that were not in the training set.
2. Evaluate: given a new image, assign it a probability density.

That is harder than it sounds. The space of 256×256 color images is astronomically large. The distribution of real cat images lives on a complicated low-dimensional manifold inside that space, and the manifold has no clean closed-form description.

Fitting a simple parametric distribution does not work. Fit a multivariate Gaussian to images of the digits 0 and 1, and the mean of that Gaussian is a blurry smear, the average of a zero and a one, which is not a valid digit. Averages of real images are not real images. Real image distributions are deeply non-Gaussian and non-convex.

The deep learning answer is to start with something simple and transform it into something complex.

## The shared foundation

Here is the recipe nearly all deep generative models share:

1. Sample simple noise: z ~ N(0, I)
2. Apply a learned transformation: x = T_w(z)
3. Call x the generated sample.

T_w is a neural network with learnable parameters w. If it is expressive enough, it can warp the simple Gaussian into whatever complicated shape the data actually lives on.

Generating samples is easy: draw z and compute T_w(z). Computing the *probability* of a given data point x is the hard part, and how a model handles that is what separates normalizing flows from diffusion models.

## Part I: Normalizing flows

### The naive approach, and why it fails

Suppose T_w is invertible, so we can write z = T_w^{-1}(x). We know how to evaluate p_Z(z), since Z is a standard Gaussian. So perhaps:

> **Tempting (wrong) claim:** log p_X(x) = log p_Z(T_w^{-1}(x))

Plug x back through the inverse and read off the density. Understanding why that fails is the whole key to normalizing flows.

### Densities don't transform naively

Probability densities quantify mass per unit volume, and invertible transformations change volume. Compress a region of space and the density there must increase to conserve total probability mass. Expand it and the density drops.

A 1D example makes this concrete. Suppose Z ~ p_Z and X = f(Z) = 2Z, stretching the real line by a factor of 2. The distribution of X is twice as spread out, so to keep the total area under the density equal to 1, the density of X must be half as tall:

```
p_X(x) = p_Z(x/2) · (1/2)
```

That factor of 1/2 is the derivative of the inverse f^{-1}(x) = x/2. In general, for any 1D monotone transformation:

```
p_X(x) = p_Z(f^{-1}(x)) · |df^{-1}(x)/dx|
```

This is the change of variables formula in 1D. The derivative of the inverse tells you how much the transformation locally stretches or compresses the axis, and transforming densities means accounting for it.

### The Jacobian

In higher dimensions, the local volume scaling factor of a transformation f: R^d → R^d is captured by the Jacobian matrix:

```
         [ ∂x₁/∂z₁   ···   ∂x₁/∂z_d ]
J_f(z) = [    ⋮       ⋱       ⋮      ]
         [ ∂x_d/∂z₁  ···  ∂x_d/∂z_d ]
```

A d×d matrix of all partial derivatives. Its determinant, |det J_f(z)|, measures the factor by which f locally scales volume near z. It is the multidimensional version of "how much is the axis being stretched here?"

Two identities follow from the inverse function theorem:

```
J_{f^{-1}}(x) = (J_f(z))^{-1}    with z = f^{-1}(x)

|det J_{f^{-1}}(x)| = 1 / |det J_f(z)|
```

The d-dimensional change of variables formula is:

```
p_X(x) = p_Z(f^{-1}(x)) · |det J_{f^{-1}}(x)|
```

Or equivalently:

```
p_X(x) = p_Z(z) · |det J_f(z)|^{-1},    where z = f^{-1}(x)
```

Taking logarithms, which is what we use in practice:

```
log p_X(x) = log p_Z(f^{-1}(x)) + log |det J_{f^{-1}}(x)|
```

That second term, `log |det J_{f^{-1}}(x)|`, is the Jacobian correction the naive approach was missing. Drop it and you are not computing a valid probability density.

### The correct training objective

Given a dataset {x^(n)}, the maximum likelihood objective for a normalizing flow, an invertible neural network f_θ, is:

```
max_θ  Σ_n  [ log p_Z(f_θ^{-1}(x^(n))) + log |det J_{f_θ^{-1}}(x^(n))| ]
```

The first term pushes the encoder to map data into regions of high probability under the base Gaussian. The second accounts for how much the transformation warps volume at each data point. Both are necessary.

### Stacking flows

One invertible transformation is rarely expressive enough, so in practice we compose many:

```
z₀ = z,   z₁ = f₁(z₀),   z₂ = f₂(z₁),   …,   x = f_K(z_{K-1})
```

The log-likelihood decomposes via the chain rule:

```
log p_X(x) = log p_Z(z₀) + Σ_{i=1}^{K}  log |det J_{f_i^{-1}}(z_i)|
```

Each layer contributes its own Jacobian correction and you sum them. That is where the name comes from: data flows through a sequence of invertible transformations, accumulating Jacobian terms on the way.

### The computational problem

Computing the determinant of a general d×d matrix costs O(d³). For a 256×256 color image, d ≈ 200,000, so the Jacobian has around 4×10^10 entries. You cannot store it, let alone take its determinant.

The way out is structural. If the Jacobian is triangular, its determinant is the product of the diagonal:

```
det(triangular matrix) = Π_i  (diagonal entries)
```

That costs O(d), and that single trick is the computational foundation of the entire field.

### Real NVP and affine coupling layers

Real NVP (Dinh et al., 2016) is the canonical example of how to get a tractable Jacobian, and its building block is the affine coupling layer.

Split the input into two halves, x = [x_a, x_b], and define:

```
y_a = x_a
y_b = x_b ⊙ exp(s(x_a)) + t(x_a)
```

s (scale) and t (translate) are arbitrary neural networks taking x_a as input, and ⊙ is elementwise multiplication.

The Jacobian is:

```
J_f = [ I_a                   0               ]
      [ ∂y_b/∂x_a    diag(exp(s(x_a)))        ]
```

The upper-left block is the identity, since y_a = x_a, and the lower-right block is diagonal. The matrix is block-lower-triangular, so the determinant is the product of the lower-right diagonal:

```
log |det J_f| = Σ_i  s_i(x_a)
```

O(d). The inverse is trivial too, and notably you never have to invert the neural networks s and t:

```
x_a = y_a
x_b = (y_b - t(y_a)) ⊙ exp(-s(y_a))
```

You evaluate s and t in the forward direction even while inverting, which makes the inverse as cheap as the forward pass.

The catch is that x_a is never directly transformed while it is doing the conditioning. To make sure every dimension eventually gets transformed, you alternate the mask: odd layers transform x_b conditioned on x_a, even layers do the reverse. After a few layers, every dimension has had its turn.

Real NVP stacks these coupling layers with permutations between them to encourage global mixing, and trains by maximizing the exact log-likelihood. No approximations and no bounds.

### The tension

Normalizing flows give you exact likelihoods, exact inference, and fast sampling. The constraints are real, though: you cannot use arbitrary neural networks, because invertibility and triangular Jacobians are required, which limits expressiveness relative to unconstrained architectures. Exactness has a price and this is it.

## Interlude: the ELBO

Diffusion models need one more piece of machinery first, the Evidence Lower BOund.

### The core identity

Suppose we have a model p(x, z) over observed data x and latent variables z. We want to optimize log p(x), but the marginal ∫ p(x, z) dz is intractable.

Here is an identity that holds for *any* distribution q(z):

```
log p(x) = E_{q(z)}[ log p(x,z)/q(z) ]  +  E_{q(z)}[ log q(z)/p(z|x) ]
              ⎣_____________________⎦        ⎣________________________⎦
                       ELBO                       KL[q(z) ∥ p(z|x)]
```

Since KL divergence is always ≥ 0:

```
log p(x) ≥ ELBO
```

Maximizing the ELBO both tightens the bound, pushing ELBO toward log p(x), and minimizes the KL divergence of q from the true posterior p(z|x), without ever computing p(z|x) directly. The same decomposition underpins VAEs, variational EM, and diffusion models.

## Part II: Diffusion models

### A different philosophy

Normalizing flows ask how to transform a simple distribution into a complex one while tracking exact probability. Diffusion models ask what happens if you just learn to undo noise, one small step at a time.

It sounds less principled and it works extraordinarily well. There are no invertible architectures, no Jacobian computations, and training is ordinary regression.

### The forward process

Let x₀ be a clean training image. Define increasingly noisy versions x₁, x₂, ..., x_L by repeatedly applying:

```
q(x_i | x_{i-1}) = N(x_i | √(1-β²_i) · x_{i-1},  β²_i · I)
```

At each step the image is slightly scaled down and Gaussian noise is added, with β_i controlling how aggressively signal is destroyed at step i.

The coefficient √(1-β²_i) is chosen deliberately. If Var(x_{i-1}) = I, then:

```
Var(x_i) = (1-β²_i) · I + β²_i · I = I
```

The variance stays constant across steps. Without that normalization the distribution would either explode or vanish.

After L steps, typically L = 1000, virtually all signal from x₀ is gone:

```
q(x_L | x₀) ≈ N(0, I)
```

Nothing is learned in any of this. The forward process is a fixed mathematical procedure.

### The shortcut: closed-form marginals

You can jump directly to any noise level without simulating the intermediate steps. Define α_i = √(1-β²_i) and ᾱ_i = ∏_{k=1}^{i} α_k. Then:

```
q(x_i | x₀) = N(x_i | ᾱ_i · x₀,  (1-ᾱ²_i) · I)
```

Equivalently:

```
x_i = ᾱ_i · x₀ + √(1-ᾱ²_i) · ε,    ε ~ N(0, I)
```

x_i is a linear combination of the original image and fresh noise. As i increases, ᾱ_i shrinks toward 0 and the image fades into noise. The shortcut is what makes training affordable: without it, every gradient step would require simulating a full L-step trajectory.

### The reverse process

The generative model P_φ runs the process backwards:

```
P_φ(x_{i-1} | x_i) = N(x_{i-1} | μ_φ(x_i, i),  σ²(i) · I)
```

μ_φ is a neural network, in practice usually a large U-Net or Transformer, that takes the noisy image x_i and the time step i and predicts the mean of a Gaussian for the denoised x_{i-1}.

This is the part that buys diffusion models their freedom. The network does not need to be invertible and carries no Jacobian constraint, so it can be any architecture at all.

We also define P_φ(x_L) = N(0, I), since the forward process ends near a standard Gaussian.

### The training objective

We want to maximize log P_φ(x₀). The exact marginal means integrating over all possible trajectories, which is intractable, so we use the ELBO:

```
ELBO(x₀) = E_{q(x_{1:L}|x₀)}[ log P_φ(x_{0:L}) / q(x_{1:L}|x₀) ]
```

And by the ELBO decomposition:

```
log P_φ(x₀) = ELBO(x₀) + KL[q(x_{1:L}|x₀) ∥ P_φ(x_{1:L}|x₀)]
```

The KL gap gets very small when μ_φ is powerful and β_i is small at each step. In models like Stable Diffusion the gap is tiny, which is a large part of why the images are so good.

### It reduces to regression

Writing out the product structure of P_φ and q:

```
ELBO(x₀) = E_{q(x_L|x₀)}[ log P_φ(x_L) ]
           + Σ_{i=1}^{L}  E_{q(x_i, x_{i-1}|x₀)}[ log P_φ(x_{i-1}|x_i) / q(x_i|x_{i-1}) ]
```

The first term involves P_φ(x_L) = N(0, I), which has no learnable parameters and is therefore a constant. The q terms in the denominator have no parameters either. Dropping constants leaves:

```
Σ_{i=1}^{L}  E_{q(x_i, x_{i-1}|x₀)}[ log P_φ(x_{i-1}|x_i) ]
```

Substituting P_φ(x_{i-1}|x_i) = N(μ_φ(x_i, i), σ²(i)·I) and taking the log of the Gaussian:

```
ELBO(x₀)  =  C'  -  Σ_{i=1}^{L}  E_q[  1/(2σ²(i))  ·  ‖x_{i-1} - μ_φ(x_i, i)‖²  ]
```

Mean-squared error regression. μ_φ is trained to predict x_{i-1}, the slightly less noisy image, from x_i, the slightly more noisy one. All the variational machinery and the entire forward process derivation collapse into training a neural network to denoise images.

### Training algorithm

Because any x_i can be sampled directly from x₀ with the closed-form marginal, and the sum over i can be estimated by sampling a single random time step, each training step is:

1. Sample a training image x₀
2. Sample a random time step i ~ Uniform(1, ..., L)
3. Sample noise ε ~ N(0, I)
4. Compute the noisy image: x_i = ᾱ_i · x₀ + √(1-ᾱ²_i) · ε
5. Predict x_{i-1} using μ_φ(x_i, i)
6. Compute MSE loss, backpropagate, update parameters

No trajectory simulation, no chain of L forward passes per update. Corrupt an image to a random noise level, predict the denoised version, compute a loss.

### Generation

Once training is done, generating a sample is:

1. Sample x_L ~ N(0, I), pure noise
2. For i = L, L-1, ..., 1: sample x_{i-1} ~ N(μ_φ(x_i, i), σ²(i)·I)
3. Return x₀

Each step is one neural network forward pass. With L = 1000, one image costs 1000 evaluations, far slower than a normalizing flow, which needs one. DDIM sampling cuts this to around 50 steps with minimal quality loss.

---

## Part III: Putting the two together

The two frameworks make opposite bets.

Normalizing flows insist on exactness, and pay for it in architectural constraint: every transformation must be invertible with a tractable Jacobian, which limits expressiveness.

Diffusion models relax exactness with a variational bound and get complete architectural freedom in return. The denoiser can be any neural network. The costs are approximate likelihoods and slow generation.

| Property                 | Normalizing Flows                | Diffusion Models        |
| ------------------------ | -------------------------------- | ----------------------- |
| Likelihood computation   | Exact                            | Lower bound (ELBO)      |
| Architecture constraints | Invertible + triangular Jacobian | Unconstrained           |
| Sampling speed           | Fast (single forward pass)       | Slow (L forward passes) |
| Training objective       | Exact MLE                        | MSE regression          |
| Practical image quality  | Good                             | State of the art        |

### Why diffusion models won in practice

The quality gap is enormous. Stable Diffusion, DALL-E 2 and Sora are all diffusion models. The reason is architectural freedom: diffusion models can use U-Nets with attention, Transformers, and anything else the community has spent years optimizing for images. Normalizing flows have to use architectures shaped by invertibility constraints, which makes those same advances much harder to absorb.

### The ELBO is everywhere

Studying these models together makes it obvious how often the ELBO turns up. VAEs use it, variational EM uses it, diffusion models use it. Even normalizing flows can be read as a special case of variational inference where the variational family is expressive enough that the gap collapses to zero and the bound becomes exact.

The general principle: when you cannot compute the marginal likelihood exactly, find a tractable lower bound and maximize that instead. Different models are different choices of how to parameterize the variational distribution and how to define the generative model.

---

## A few things worth sitting with

The Jacobian correction is not optional. It can look like a correction factor you might get away with dropping early in training, and it is not. Without it you are optimizing the wrong objective: your model learns to map data into regions of high prior probability under p_Z regardless of whether that mapping preserves probability mass. The Jacobian term is what makes the transformation define a valid density.

Diffusion models are learned denoisers. It is easy to get lost in the ELBO derivation and lose sight of the training objective. Strip it back and you are training a network to remove Gaussian noise from images at random noise levels. It produces a generative model because the denoising process, iterated from pure noise, traces the reverse of a process that was designed to turn data into Gaussian noise. The variational machinery is there to make that rigorous; the training signal underneath is simple.

Expressiveness against tractability never goes away. Every method in probabilistic machine learning navigates some version of this. Normalizing flows sit at one extreme with exact computation and constrained architecture, diffusion models at the other with an approximate bound and no constraint. Seeing the tradeoff explicitly is what lets you reason about which approach suits a problem, and about what the next generation of methods might look like.

## The essential math

Normalizing flows, change of variables:

```
log p_X(x) = log p_Z(f^{-1}(x)) + log |det J_{f^{-1}}(x)|
```

For a composition of K transformations:

```
log p_X(x) = log p_Z(z₀) + Σ_{i=1}^{K}  log |det J_{f_i^{-1}}(z_i)|
```

Affine coupling layer (Real NVP), O(d) log-determinant:

```
y_a = x_a
y_b = x_b ⊙ exp(s(x_a)) + t(x_a)
log |det J| = Σ_i  s_i(x_a)
```

---

Diffusion models, forward and reverse.

Forward process, step by step:

```
q(x_i | x_{i-1}) = N(x_i | √(1-β²_i) · x_{i-1},  β²_i · I)
```

Closed-form marginal, jumping to any noise level directly:

```
x_i = ᾱ_i · x₀ + √(1-ᾱ²_i) · ε,    ε ~ N(0, I)
```

Reverse model:

```
P_φ(x_{i-1} | x_i) = N(x_{i-1} | μ_φ(x_i, i),  σ²(i) · I)
```

Training objective, simplified from the ELBO:

```
min_φ  Σ_{i=1}^{L}  E_q[  ‖x_{i-1} - μ_φ(x_i, i)‖²  ]
```

Which in practice means training a neural network to predict the denoised image from the noisy one, at random noise levels.

## Closing thought

What I find compelling about these two models is that they take completely different philosophical stances toward the same problem, and both stances are internally consistent and mathematically principled.

The flow refuses to approximate, and pays whatever architectural cost that demands to keep its bookkeeping perfect. The diffusion model accepts a variational bound and slow sampling in exchange for using any neural network it wants, which means it can be as expressive as the best of modern deep learning.

Empirically the pragmatism has paid off. The exactness of flows is still genuinely valuable in scientific modeling, likelihood-based anomaly detection, and conditional density estimation, where an approximate bound does not cut it.

Both attitudes have their place, and both make far more sense once you have actually worked through the mathematics.

_Sources: Lecture notes and slides from CMPSCI 689 (Machine Learning), UMass Amherst, Fall 2025. Dinh et al., "Density Estimation Using Real NVP" (2016). Ho et al., "Denoising Diffusion Probabilistic Models" (2020). Rezende & Mohamed, "Variational Inference with Normalizing Flows" (2015)._
