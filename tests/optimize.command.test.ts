import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';

const proposeMock = vi.fn();
vi.mock('../src/optimize/optimizer-model', () => ({
  OptimizerModel: class { constructor() {} proposeCandidates = proposeMock; },
}));

const runEvalGroupMock = vi.fn();
vi.mock('../src/optimize/evaluate', () => ({
  runEvalGroup: (...a: any[]) => runEvalGroupMock(...a),
  buildEnv: () => ({}),
}));

import { runOptimize } from '../src/optimize/command';

let dir: string;
beforeEach(async () => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'optcmd-'));
  await fs.writeFile(path.join(dir, 'SKILL.md'), '---\nname: x\n---\noriginal body');
  await fs.writeFile(path.join(dir, 'eval.yaml'),
    'version: "1"\ntasks:\n  - name: v\n    group: validation\n    instruction: i\n    graders:\n      - type: deterministic\n        run: echo ok\n');
  await fs.writeFile(path.join(dir, 'optimize.yaml'),
    `skill:\n  path: ./SKILL.md\neval: ./eval.yaml\noptimizer:\n  provider: anthropic\n  max_iterations: 1\n  candidates_per_iteration: 1\nacceptance:\n  minimum_improvement: 0.02\n  train_gate: true\nexecution:\n  trials: { train: 1, validation: 1, test: 1 }\n`);
});

function groupResult(group: string, score: number) {
  return { group, score, tasks: [{ name: 'v', passRate: score, failureDetails: [] }], processFailed: false };
}

describe('runOptimize', () => {
  it('accepts a candidate that improves validation and writes best skill', async () => {
    // baseline train, baseline validation, candidate train, candidate validation, final test
    runEvalGroupMock
      .mockResolvedValueOnce(groupResult('train', 0.7))        // baseline train
      .mockResolvedValueOnce(groupResult('validation', 0.68))  // baseline validation
      .mockResolvedValueOnce(groupResult('train', 0.75))       // candidate train
      .mockResolvedValueOnce(groupResult('validation', 0.8))   // candidate validation
      .mockResolvedValueOnce(groupResult('test', 0));          // final test (no test tasks -> score 0)
    proposeMock.mockResolvedValueOnce([{ skillText: '---\nname: x\n---\nimproved body' }]);

    const report = await runOptimize(dir, { config: path.join(dir, 'optimize.yaml'), nowIso: 'T' });

    expect(report.baseline.validation.score).toBe(0.68);
    expect(report.iterations[0].candidates[0].status).toBe('accepted');
    expect(report.best.validation_score).toBe(0.8);
    const best = await fs.readFile(path.join(dir, '.skillgrade/optimize/best.SKILL.md'), 'utf-8');
    expect(best).toContain('improved body');
    // original never overwritten
    expect(await fs.readFile(path.join(dir, 'SKILL.md'), 'utf-8')).toContain('original body');
  });

  it('rejects a candidate that fails the train gate and keeps the original as best', async () => {
    runEvalGroupMock
      .mockResolvedValueOnce(groupResult('train', 0.7))
      .mockResolvedValueOnce(groupResult('validation', 0.68))
      .mockResolvedValueOnce(groupResult('train', 0.5))   // candidate train regresses -> gate fails
      .mockResolvedValueOnce(groupResult('test', 0));
    proposeMock.mockResolvedValueOnce([{ skillText: '---\nname: x\n---\nworse body' }]);

    const report = await runOptimize(dir, { config: path.join(dir, 'optimize.yaml'), nowIso: 'T' });
    expect(report.iterations[0].candidates[0].status).toBe('rejected');
    expect(report.iterations[0].candidates[0].reason).toBe('train_score_regressed');
    const best = await fs.readFile(path.join(dir, '.skillgrade/optimize/best.SKILL.md'), 'utf-8');
    expect(best).toContain('original body');
  });

  it('dry-run runs baseline only and proposes nothing', async () => {
    runEvalGroupMock
      .mockResolvedValueOnce(groupResult('train', 0.7))
      .mockResolvedValueOnce(groupResult('validation', 0.68));
    const report = await runOptimize(dir, { config: path.join(dir, 'optimize.yaml'), dryRun: true, nowIso: 'T' });
    expect(proposeMock).not.toHaveBeenCalled();
    expect(report.iterations).toEqual([]);
  });

  it('throws when eval.yaml has no validation task', async () => {
    await fs.writeFile(path.join(dir, 'eval.yaml'),
      'version: "1"\ntasks:\n  - name: t\n    group: train\n    instruction: i\n    graders:\n      - type: deterministic\n        run: echo ok\n');
    await expect(runOptimize(dir, { config: path.join(dir, 'optimize.yaml'), nowIso: 'T' }))
      .rejects.toThrow('group: validation');
  });
});
