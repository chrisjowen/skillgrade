import { describe, it, expect } from 'vitest';
import * as path from 'path';
import { loadEvalConfig } from '../src/core/config';
import { loadOptimizeConfig } from '../src/optimize/config';

const exDir = path.resolve(__dirname, '../examples/caveman-optimize');

describe('caveman-optimize example', () => {
  it('eval.yaml loads and tasks carry the expected groups', async () => {
    const cfg = await loadEvalConfig(exDir);
    const byName = Object.fromEntries(cfg.tasks.map(t => [t.name, t.group]));
    expect(byName).toEqual({ incident: 'train', onboarding: 'validation', release: 'test' });
  });

  it('optimize.yaml loads and resolves paths', async () => {
    const cfg = await loadOptimizeConfig(path.join(exDir, 'optimize.yaml'));
    expect(cfg.skillPath).toBe(path.join(exDir, 'SKILL.md'));
    expect(cfg.evalDir).toBe(exDir);
    expect(cfg.optimizer.provider).toBe('anthropic');
  });
});
