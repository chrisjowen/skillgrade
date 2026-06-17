import { describe, it, expect, beforeEach } from 'vitest';
import * as fs from 'fs-extra';
import * as path from 'path';
import * as os from 'os';
import { validateCandidate, writeCandidateSkill, cleanupDir } from '../src/optimize/workspace';

const WITH_FM = '---\nname: demo\ndescription: d\n---\n# Demo\nbody';

describe('validateCandidate', () => {
  it('rejects empty text', () => {
    expect(validateCandidate('   \n', WITH_FM, 20000)).toEqual({ ok: false, reason: 'empty' });
  });
  it('rejects oversize text', () => {
    const big = '---\nname: x\n---\n' + 'a'.repeat(50);
    expect(validateCandidate(big, WITH_FM, 10).ok).toBe(false);
    expect(validateCandidate(big, WITH_FM, 10).reason).toBe('too_large');
  });
  it('rejects missing frontmatter when original had it', () => {
    expect(validateCandidate('# no frontmatter', WITH_FM, 20000)).toEqual({ ok: false, reason: 'invalid_frontmatter' });
  });
  it('rejects frontmatter without a name', () => {
    expect(validateCandidate('---\ndescription: d\n---\nbody', WITH_FM, 20000).reason).toBe('invalid_frontmatter');
  });
  it('accepts a valid frontmatter rewrite', () => {
    expect(validateCandidate('---\nname: demo2\n---\nnew body', WITH_FM, 20000)).toEqual({ ok: true });
  });
  it('does not require frontmatter when the original had none', () => {
    expect(validateCandidate('# just a heading\ntext', '# original\ntext', 20000)).toEqual({ ok: true });
  });
});

describe('writeCandidateSkill', () => {
  it('writes SKILL.md into an id subdir and returns that dir', async () => {
    const base = await fs.mkdtemp(path.join(os.tmpdir(), 'cand-'));
    const dir = await writeCandidateSkill(base, 'iter1-c1', '---\nname: x\n---\nbody');
    expect(dir).toBe(path.join(base, 'iter1-c1'));
    expect(await fs.readFile(path.join(dir, 'SKILL.md'), 'utf-8')).toContain('name: x');
    await cleanupDir(base);
    expect(await fs.pathExists(base)).toBe(false);
  });
});
