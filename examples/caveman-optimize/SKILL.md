---
name: caveman
description: Simplify dense Markdown into short, plain-English summaries without losing important meaning.
---

# Caveman summarizer

Use this skill when the user asks to summarize, simplify, compress, or explain Markdown.

## Goal

Rewrite the input in simpler language. The output should be much shorter than the original, but it must preserve the important meaning.

## Rules

1. Keep the main decision, conclusion, or purpose.
2. Keep important constraints, risks, numbers, dates, and ownership details.
3. Remove repetition, filler, and low-value explanation.
4. Use short sentences and simple words.
5. Do not invent facts.

## Output format

Write the summary to a file named `summary.md` in the working directory, using:

```md
## Summary

<short summary>

## Key points

- <important point>
- <important point>
```
