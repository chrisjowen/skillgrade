import { EvalGroupResult, ProposalInput } from './types';

export function stripCodeFences(text: string): string {
    let t = text.trim();
    // Strip a single leading fence line (``` or ```md / ```markdown) and a trailing fence.
    const fenceStart = t.match(/^```[a-zA-Z]*\s*\n/);
    if (fenceStart) {
        t = t.slice(fenceStart[0].length);
        t = t.replace(/\n?```\s*$/, '');
    }
    return t.trim();
}

export function buildEvalSummary(
    baseline: { train: EvalGroupResult; validation: EvalGroupResult },
    history: string[],
): string {
    const lines = [
        `Baseline train score: ${baseline.train.score.toFixed(3)}`,
        `Baseline validation score: ${baseline.validation.score.toFixed(3)}`,
    ];
    if (history.length > 0) {
        lines.push('', 'Recent candidate outcomes:', ...history.slice(-6));
    }
    return lines.join('\n');
}

export function buildFailureSummary(results: EvalGroupResult[]): string {
    const lines: string[] = [];
    for (const r of results) {
        for (const t of r.tasks) {
            if (t.passRate >= 1) continue;
            lines.push(`- ${t.name} (${r.group}): ${t.passRate.toFixed(2)}`);
            for (const d of t.failureDetails.slice(0, 3)) {
                lines.push(`  - ${d.replace(/\s+/g, ' ').slice(0, 200)}`);
            }
        }
    }
    return lines.length ? lines.join('\n') : 'No specific failures recorded.';
}

export function buildProposalPrompt(input: ProposalInput): string {
    return `You are improving an agent skill. The skill is evaluated by automated skillgrade evals.

Your job: rewrite SKILL.md so its validation score is likely to improve.

Rules:
- Return the COMPLETE new SKILL.md and nothing else.
- No Markdown code fences around it. No commentary.
- Preserve valid YAML frontmatter if present.
- Improve general behavior; do not overfit to grader wording or stuff keywords.
- Keep the skill clear and usable. Prefer focused, targeted changes.
- Keep the file under ${input.maxSkillBytes} bytes.

Current SKILL.md:
${input.skillText}

Recent evaluation summary:
${input.evalSummary}

Recent failures:
${input.failureSummary}
`;
}
