import { describe, it, expect, beforeEach } from 'vitest';
import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import { makeDiff, writeOptimizeReport, writeBestSkill, writeCandidateArtifacts } from '../src/optimize/report';

let outDir: string;
let bestSkill: string;
function cfg(): any {
  return {
    output: { dir: outDir, bestSkill, writeCandidateSkills: true, writeCandidateDiffs: true, writeReports: true },
  };
}

beforeEach(async () => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'optrep-'));
  outDir = path.join(base, '.skillgrade/optimize');
  bestSkill = path.join(base, 'best.SKILL.md');
});

describe('makeDiff', () => {
  it('produces a unified diff that mentions changed lines', () => {
    const d = makeDiff('old line\n', 'new line\n');
    expect(d).toContain('-old line');
    expect(d).toContain('+new line');
  });
});

describe('writeBestSkill', () => {
  it('writes the primary best skill and the convenience copy', async () => {
    const p = await writeBestSkill(cfg(), '# Best');
    expect(p).toBe(path.join(outDir, 'best.SKILL.md'));
    expect(await fs.readFile(p, 'utf-8')).toBe('# Best');
    expect(await fs.readFile(bestSkill, 'utf-8')).toBe('# Best');
  });
});

describe('writeCandidateArtifacts', () => {
  it('writes candidate skill and diff under the iteration dir', async () => {
    const { skillPath, diffPath } = await writeCandidateArtifacts(cfg(), 1, 2, {
      candidateText: '# New', originalText: '# Old',
    });
    expect(skillPath).toBe(path.join(outDir, 'iterations', '001', 'candidate-002', 'candidate.SKILL.md'));
    expect(await fs.pathExists(skillPath!)).toBe(true);
    expect(await fs.pathExists(diffPath!)).toBe(true);
  });
});

describe('writeOptimizeReport', () => {
  it('writes optimize-report.json', async () => {
    await writeOptimizeReport(cfg(), {
      config_path: 'optimize.yaml', skill_path: 'SKILL.md',
      started_at: 'A', finished_at: 'B',
      baseline: { train: { score: 0.7 }, validation: { score: 0.68 } },
      best: { iteration: 1, candidate: 2, validation_score: 0.76, test_score: 0.74, best_skill_path: 'x' },
      iterations: [],
    });
    const written = JSON.parse(await fs.readFile(path.join(outDir, 'optimize-report.json'), 'utf-8'));
    expect(written.best.validation_score).toBe(0.76);
  });
});
