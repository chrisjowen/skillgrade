import { describe, it, expect, beforeEach } from 'vitest';
import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import { loadOptimizeConfig } from '../src/optimize/config';

let dir: string;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'optcfg-'));
});

async function writeProject(yaml: string) {
  await fs.writeFile(path.join(dir, 'optimize.yaml'), yaml);
  await fs.writeFile(path.join(dir, 'SKILL.md'), '---\nname: x\n---\nbody');
  await fs.writeFile(path.join(dir, 'eval.yaml'), 'version: "1"\ntasks:\n  - name: t\n    instruction: i\n    graders:\n      - type: deterministic\n        run: echo ok\n');
}

const VALID = `skill:
  path: ./SKILL.md
eval: ./eval.yaml
optimizer:
  provider: anthropic
  model: claude-sonnet-4-20250514
  max_iterations: 3
  candidates_per_iteration: 2
  temperature: 0.4
mutation:
  max_skill_bytes: 20000
acceptance:
  minimum_improvement: 0.02
  train_gate: true
execution:
  trials:
    train: 1
    validation: 3
    test: 5
  parallel: 1
  timeout_seconds: 600
  run_test_at_baseline: false
output:
  dir: ./.skillgrade/optimize
  best_skill: ./best.SKILL.md
  write_candidate_skills: true
  write_candidate_diffs: true
  write_reports: true
`;

describe('loadOptimizeConfig', () => {
  it('throws when the config file is missing', async () => {
    await expect(loadOptimizeConfig(path.join(dir, 'nope.yaml'))).rejects.toThrow('optimize config not found');
  });

  it('loads a valid config and resolves paths against the config dir', async () => {
    await writeProject(VALID);
    const cfg = await loadOptimizeConfig(path.join(dir, 'optimize.yaml'));
    expect(cfg.skillPath).toBe(path.join(dir, 'SKILL.md'));
    expect(cfg.evalDir).toBe(dir);
    expect(cfg.optimizer.provider).toBe('anthropic');
    expect(cfg.optimizer.maxIterations).toBe(3);
    expect(cfg.trials.validation).toBe(3);
    expect(cfg.acceptance.minimumImprovement).toBe(0.02);
    expect(cfg.output.dir).toBe(path.join(dir, '.skillgrade/optimize'));
    expect(cfg.output.bestSkill).toBe(path.join(dir, 'best.SKILL.md'));
  });

  it('throws when SKILL.md does not exist', async () => {
    await fs.writeFile(path.join(dir, 'optimize.yaml'), VALID);
    await fs.writeFile(path.join(dir, 'eval.yaml'), 'version: "1"\ntasks: []');
    await expect(loadOptimizeConfig(path.join(dir, 'optimize.yaml'))).rejects.toThrow('SKILL.md not found');
  });

  it('throws when the optimizer provider is invalid', async () => {
    await writeProject(VALID.replace('provider: anthropic', 'provider: bogus'));
    await expect(loadOptimizeConfig(path.join(dir, 'optimize.yaml'))).rejects.toThrow('optimizer.provider');
  });

  it('applies defaults for optional fields', async () => {
    await writeProject(`skill:
  path: ./SKILL.md
eval: ./eval.yaml
optimizer:
  provider: openai
`);
    const cfg = await loadOptimizeConfig(path.join(dir, 'optimize.yaml'));
    expect(cfg.optimizer.model).toBeTruthy();          // defaulted from DEFAULT_MODELS
    expect(cfg.optimizer.maxIterations).toBe(5);        // default
    expect(cfg.optimizer.candidatesPerIteration).toBe(2);
    expect(cfg.maxSkillBytes).toBe(20000);
    expect(cfg.acceptance.minimumImprovement).toBe(0.02);
    expect(cfg.acceptance.trainGate).toBe(true);
    expect(cfg.trials).toEqual({ train: 1, validation: 3, test: 5 });
    expect(cfg.runTestAtBaseline).toBe(false);
    expect(cfg.output.dir).toBe(path.join(dir, '.skillgrade/optimize'));
  });
});
