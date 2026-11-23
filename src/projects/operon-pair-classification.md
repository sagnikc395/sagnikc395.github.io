---
kind: research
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
  - title: "Write-up: Can protein language models tell which genes work together?"
    url: /blog/scope_operon_classification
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

## The question

Bacteria pack functionally related genes into single transcription units called operons: one promoter, one mRNA, several proteins. Knowing which genes are co-operonic tells you about regulatory relationships and lets you annotate unknown genes from their neighbors. Confirming it experimentally is slow and has only been done for a handful of well-studied organisms, so for most sequenced genomes the annotation does not exist.

SCOPE asks whether it can be predicted from sequence alone, as a binary question: given two consecutive genes, do they belong to the same transcription unit?

## What it compares

The framing comes from DGEB, the Diverse Genomic Embedding Benchmark, which tests whether learned sequence representations encode biologically meaningful relationships. Training pairs come from ODB across *E. coli*, *Vibrio cholerae*, and *Synechococcus elongatus*, with final evaluation on the DGEB sets.

Every model uses the same Siamese fusion, `[u, v, u−v, |u−v|, u⊙v]`. What changes is where `u` and `v` come from.

The physicochemical baselines build a 61-dimensional vector per protein: amino acid frequencies, biochemical group frequencies, hydrophobicity, net charge, molecular weight, aromaticity, aliphatic index, log length, Shannon entropy, max run fraction, unique amino acid fraction, and group-level bigrams. Fusion takes a pair to 305 dimensions. Logistic regression runs with L2, `C=1.0`, balanced class weights and standardized features; XGBoost with 300 estimators, max depth 6, learning rate 0.05, `scale_pos_weight` set to the class ratio, and early stopping on validation AUC.

The Siamese MLPs replace that vector with a frozen protein language model encoder, mean-pooled over token positions. ESM-2 3B gives 2,560-dimensional embeddings, fusing to 10,240, into an MLP of `[4096, 1024, 256, 64]`. ProtBERT-BFD gives 1,024 dimensions, fusing to 5,120, into `[2048, 512, 128, 32]`. Both train with AdamW at lr 1e-4, `BCEWithLogitsLoss` with `pos_weight` for the class imbalance, dropout, BatchNorm, label smoothing 0.1, cosine annealing, and early stopping on validation AUROC.

## Results

| Model                      | ROC-AUC | Average Precision |
| -------------------------- | ------- | ----------------- |
| Logistic Regression        | 0.6252  | 0.41              |
| XGBoost                    | 0.6160  | 0.40              |
| ESM-2 3B + MLP             | 0.7104  | 0.52              |
| ProtBERT-BFD + MLP         | 0.7064  | 0.51              |
| DGEB baseline (cosine sim) | n/a     | 0.52              |

Two findings, pulling in opposite directions.

Protein language model embeddings beat hand-crafted features by roughly 10 points of ROC-AUC. Composition and hydrophobicity statistics do not capture enough about what a protein does to identify functional co-membership; a transformer trained on evolutionary sequence data encodes something that does.

The learned classifier then adds almost nothing over the unsupervised baseline. DGEB's ESM-2 embeddings plus cosine similarity reach 0.5247 Average Precision; our trained Siamese MLP over the same encoder reaches 0.5172, marginally worse. The geometry of the embedding space already holds the signal, and angular distance in that space captures most of it.

Our ESM-2 3B model does reach ROC-AUC 0.71, competitive with the much newer and larger ESM-3 on the DGEB leaderboard. Reading that alongside the flat Average Precision, the model discriminates well globally while struggling to rank the genuinely co-operonic pairs at the top, which is what the rare positive class makes hard.

The practical consequence is that operon prediction at genome scale does not need a fine-tuned classifier. Embed with a pre-trained protein language model, take pairwise similarities, and you get competitive results with no labeled data for your target organism, which is the situation for any poorly characterized microbe.

The full analysis is in the [write-up](/blog/scope_operon_classification).

ref: [operon-pair-classification](https://github.com/sagnikc395/operon-pair-classification)
