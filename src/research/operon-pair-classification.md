---
title: "SCOPE: Siamese contrastive operon pair embeddings"
date: 2026-05-10
venue: CS690U, UMass Amherst
lead: Do protein language model embeddings know which bacterial genes belong to the same transcription unit? They beat hand-crafted physicochemical features by about 10 points of ROC-AUC, and a learned Siamese classifier on top of them barely improves on plain cosine similarity. The encoder is the bottleneck, not the classification head.
topics:
  [
    protein-language-models,
    siamese-networks,
    computational-biology,
    representation-learning,
    dgeb,
    bioinformatics,
    nlp,
  ]
image:
subimages:
references:
  - title: "SCOPE (pre-print)"
    url: https://arxiv.org/abs/2605.11022
    author: Chatterjee, Gupta, Rodrigues
  - title: operon-pair-classification
    url: https://github.com/sagnikc395/operon-pair-classification
    author: Sagnik Chatterjee
  - title: "DGEB: Diverse Genomic Embedding Benchmark"
    url: https://huggingface.co/datasets/tattabio/ecoli_operonic_pair
    author: Tatta Bio
  - title: ESM-2 3B
    url: https://huggingface.co/facebook/esm2_t36_3B_UR50D
    author: Lin et al.
  - title: ProtBERT-BFD
    url: https://huggingface.co/Rostlab/prot_bert_bfd
    author: Elnaggar et al.
---

Bacteria are economical organisms. When they need a set of proteins that work together, say the enzymes for metabolizing a particular sugar, they often pack the corresponding genes into a single transcription unit called an operon. One promoter, one mRNA, multiple proteins. It is a neat trick for coordinating the expression of functionally related genes.

Knowing which genes are co-operonic matters. Operon structure tells you about regulatory relationships, helps you annotate the function of unknown genes from their neighbors, and feeds directly into identifying drug targets. The problem is that confirming operon membership experimentally, by RT-PCR or RNA-seq, is slow and largely limited to a handful of well-studied bacteria. For the vast majority of sequenced microbial genomes, the data does not exist.

So, can we predict it from sequence alone?

That is what SCOPE (Siamese Contrastive Operon Pair Embeddings) tried to answer. Done with Akarsh Gupta and Kenneth Rodrigues, the project compared protein language model embeddings against traditional hand-crafted features on a binary task: given two consecutive genes in a genome, do they belong to the same transcription unit?

Link to the pre-print: [arxiv](https://arxiv.org/abs/2605.11022)

## Setup

The task is pairwise binary classification. For each pair of neighboring protein sequences, predict operonic (1) or not (0). The framing comes from the DGEB benchmark (Diverse Genomic Embedding Benchmark), which evaluates whether learned sequence representations encode biologically meaningful relationships. Training pairs come from ODB across *E. coli*, *Vibrio cholerae*, and *Synechococcus elongatus*, with final evaluation on the DGEB sets.

We tested four models.

The physicochemical baselines build a 61-dimensional vector per protein: amino acid frequencies, biochemical group frequencies, hydrophobicity, net charge, molecular weight, aromaticity, aliphatic index, log length, Shannon entropy, max run fraction, unique amino acid fraction, and group-level bigrams. Fusion takes a pair to 305 dimensions. Logistic regression runs with L2, `C=1.0`, balanced class weights and standardized features; XGBoost with 300 estimators, max depth 6, learning rate 0.05, `scale_pos_weight` set to the class ratio, and early stopping on validation AUC.

The Siamese MLPs replace that vector with a frozen protein language model encoder, mean-pooled over token positions. ESM-2 3B gives 2,560-dimensional embeddings, fusing to 10,240, into an MLP of `[4096, 1024, 256, 64]`. ProtBERT-BFD gives 1,024 dimensions, fusing to 5,120, into `[2048, 512, 128, 32]`. Both train with AdamW at lr 1e-4, `BCEWithLogitsLoss` with `pos_weight` for the class imbalance, dropout, BatchNorm, label smoothing 0.1, cosine annealing, and early stopping on validation AUROC.

The Siamese setup is identical across all four models. What differs is whether the input representation comes from hand-crafted chemistry or from a transformer that has read 250 million protein sequences.

### Why Siamese?

The standard DGEB approach embeds each sequence independently and computes cosine similarity, with no training on the classification task at all. Our hypothesis was that a learned classifier over the *joint* embedding space should do better, because cosine similarity has a known flaw: its behavior depends on the geometry induced by the encoder's training objective, and that geometry is not necessarily aligned with what you want for binary classification.

The Siamese MLP learns a decision boundary in the fused interaction space instead of relying on angular distance alone, which is better motivated for classification in theory. Whether it helps in practice is a separate question, and the answer turned out messier than we expected.

## Results

Protein language model embeddings beat physicochemical features by a wide margin.

| Model                      | ROC-AUC | Average Precision |
| -------------------------- | ------- | ----------------- |
| Logistic Regression        | 0.6252  | 0.41              |
| XGBoost                    | 0.6160  | 0.40              |
| ESM-2 3B + MLP             | 0.7104  | 0.52              |
| ProtBERT-BFD + MLP         | 0.7064  | 0.51              |
| DGEB baseline (cosine sim) | n/a     | 0.52              |

The roughly 10 point jump in ROC-AUC from physicochemical to PLM-based models is real. Amino acid composition and hydrophobicity statistics do not capture enough about what a protein does to identify functional co-membership reliably. A transformer trained on evolutionary sequence data encodes something richer: functional relationships, conserved motifs, structural tendencies, none of which survive as hand-crafted summary statistics.

The second half of the result is stranger. Our Siamese MLP does not meaningfully improve on the DGEB cosine similarity baseline in Average Precision. DGEB uses ESM-2 embeddings plus cosine similarity and gets 0.5247. Our ESM-2 3B + MLP gets 0.5172, marginally worse, despite being a learned classifier. ProtBERT-BFD + MLP gets 0.5074.

The learned classification head added almost nothing. The embedding geometry already holds the signal this task needs, and a simple similarity measure in that space captures most of it.

## An unexpected result

Despite falling slightly short of DGEB's Average Precision, our ESM-2 3B Siamese MLP reaches a ROC-AUC of 0.71, competitive with ESM-3 on the DGEB leaderboard, and ESM-3 is a considerably newer and larger model. Getting comparable discrimination out of an older, smaller encoder suggests either that learned pairwise fusion partly compensates for encoder limitations, or that ROC-AUC and Average Precision are telling different stories here.

Class imbalance matters for reading this. Most consecutive gene pairs in a genome are *not* co-operonic, so the positive class is genuinely rare. ROC-AUC is robust to imbalance because it summarizes performance across all thresholds, while Average Precision is sensitive to how well you rank positives at the top. Our model holding up on ROC-AUC while slipping on Average Precision suggests it discriminates well globally and struggles to rank the genuinely co-operonic pairs above everything else.

## Analysis

The bottleneck is the encoder rather than the classification head. Once you have good protein embeddings, the geometry of that space already reflects functional relationships well enough that cosine similarity gets you most of the way. A learned MLP on top does not hurt, and it does not help much either.

That has a practical consequence: for operon prediction at genome scale, you do not need to fine-tune a classifier. Embed sequences with a pre-trained protein language model, compute pairwise similarities, and you get competitive results with no labeled training data for your target organism. That is worth a lot when you are working on a poorly characterized microbe with no experimental operon annotations.

The physicochemical results make the same point from the other side. Hydrophobicity and amino acid composition are real features of proteins and nowhere near sufficient here. You need representations that encode evolutionary and functional context, and hand-crafted statistics do not.

## Future work

The natural follow-up is newer encoders, ESM-3, ESM-C, or other recent protein language models, to see whether the Average Precision gap closes. If the embedding geometry improves, classification performance should improve with it, with or without a learned head.

The fusion strategy is also worth revisiting. Concatenation and element-wise products are a reasonable starting point, but cross-attention between the two sequence embeddings might capture inter-sequence relationships the current approach misses.

Longer term, the question I care about is whether any of this scales. The whole point of a computational method for operon prediction is to work on organisms we know nothing about. Testing on phylogenetically diverse genomes, rather than the well-studied bacteria that dominate training data, would tell us whether protein language model embeddings generalize here, or whether they are leaning on the distribution of organisms they were trained on.

ref: [operon-pair-classification](https://github.com/sagnikc395/operon-pair-classification)
