---
title: llm-eval-arena
emoji: 📊
colorFrom: blue
colorTo: green
sdk: static
app_file: index.html
pinned: false
---

# 📊 LLM Eval Arena — Client-Side Output Evaluator & Hallucination Checker

A zero-dependency, 100% client-side evaluation workbench for comparing two LLM outputs (**Model A** vs **Model B**) against a **Reference Context** and **Ground Truth**.

## Features

- **ROUGE-L (Precision, Recall & F1):** Longest Common Subsequence (LCS) similarity against Ground Truth.
- **BLEU-1 & BLEU-2:** Modified clipped n-gram precision with length brevity penalty against Ground Truth.
- **N-gram Overlap:** Unigram, bigram, and trigram overlap ratios against Ground Truth.
- **Context Groundedness & Hallucination Check:** Measures how well each model's content words and bigrams are supported by the Reference Context, with inline token-level highlighting of grounded vs. potentially hallucinated terms.
- **Side-by-Side Visual Bar Charts:** Interactive SVG grouped bar charts comparing Model A and Model B across all core metrics.
- **Built-in Presets & Export:** Ready-to-run evaluation scenarios (RAG QA, Technical Summary, Code/API Factuality) plus JSON/Markdown report export.
