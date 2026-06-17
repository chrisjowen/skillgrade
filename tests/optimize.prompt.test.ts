import { describe, it, expect } from 'vitest';
import { buildFailureSummary, buildProposalPrompt, stripCodeFences } from '../src/optimize/prompt';
import { EvalGroupResult } from '../src/optimize/types';

describe('stripCodeFences', () => {
  it('removes a leading/trailing markdown fence', () => {
    expect(stripCodeFences('```md\n# Hi\n```')).toBe('# Hi');
  });
  it('leaves plain text untouched', () => {
    expect(stripCodeFences('# Hi\nbody')).toBe('# Hi\nbody');
  });
});

describe('buildFailureSummary', () => {
  it('lists failing tasks with their details', () => {
    const results: EvalGroupResult[] = [{
      group: 'validation', score: 0.61, processFailed: false,
      tasks: [{ name: 'onboarding', passRate: 0.61, failureDetails: ['missing manager approval'] }],
    }];
    const s = buildFailureSummary(results);
    expect(s).toContain('onboarding');
    expect(s).toContain('0.61');
    expect(s).toContain('missing manager approval');
  });
});

describe('buildProposalPrompt', () => {
  it('embeds the skill text and the constraints', () => {
    const p = buildProposalPrompt({
      skillText: 'CURRENT SKILL BODY', evalSummary: 'SUMMARY', failureSummary: 'FAILS', maxSkillBytes: 20000,
    });
    expect(p).toContain('CURRENT SKILL BODY');
    expect(p).toContain('SUMMARY');
    expect(p).toContain('FAILS');
    expect(p).toContain('COMPLETE new SKILL.md');
  });
});
