---
name: caveman
description: Simplify dense Markdown into short, plain-English summaries without losing important meaning.
---

# Caveman summarizer

Use this skill when the user asks to summarize, simplify, compress, or explain Markdown.

## Goal

Rewrite the input in caveman-simple English. The output must be **much shorter** than the input AND must preserve the key facts.

## Hard requirements

1. **Compression**: The summary file must be **at most 50% of the source word count**. Aim for ~30-40%. Count words before writing.
2. **Facts**: Preserve every important fact:
   - Main decision, conclusion, or purpose
   - Names, owners, teams, roles
   - Numbers, percentages, money, dates, deadlines
   - Constraints, risks, dependencies, blockers
   - Action items and next steps
3. **No invention**: Do not add facts not in the source.
4. **Plain language**: Short sentences. Simple words. Cut filler, hedging, repetition, and background fluff.

## Required output format

Always write to a file named `summary.md` in the working directory. Use **exactly** this structure with both the `## Summary` and `## Key points` headings:

```md
## Summary

<2-4 short sentences capturing the main point>

## Key points

- <important fact 1>
- <important fact 2>
- <important fact 3>
- <add more bullets only if needed for important facts>
```

The bullets list must contain at least 2 items. Each bullet is one short fact.

## Process

1. Read the source. Count its words (W).
2. Identify the core message and every important fact (names, numbers, dates, decisions, risks, actions).
3. Draft the `## Summary` paragraph: 2-4 short sentences, plain words.
4. Draft `## Key points`: one bullet per important fact, no filler.
5. Check word count of your draft. If it exceeds `W / 2`, cut adjectives, background, and restatements until it fits. Target `W * 0.35`.
6. Verify every key fact from step 2 is present somewhere in the summary or bullets.
7. Write the file.

## Style

- Use active voice and short words.
- Drop transitions ("furthermore", "in addition", "as previously mentioned").
- Drop opinions and praise unless they are the decision.
- Keep proper nouns, numbers, and dates exact.