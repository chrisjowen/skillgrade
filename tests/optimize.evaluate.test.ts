import { describe, it, expect, vi, beforeEach } from 'vitest';

const runEvalMock = vi.fn();
vi.mock('../src/evalRunner', () => ({
  EvalRunner: class { constructor() {} runEval = runEvalMock; },
}));
vi.mock('../src/commands/run', () => ({ prepareTempTaskDir: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../src/agents/registry', () => ({ createAgent: vi.fn().mockReturnValue({ run: vi.fn() }) }));
vi.mock('../src/providers/docker', () => ({ DockerProvider: class {} }));
vi.mock('../src/providers/local', () => ({ LocalProvider: class {} }));
vi.mock('fs-extra', () => ({ remove: vi.fn().mockResolvedValue(undefined), ensureDir: vi.fn() }));

const loadEvalConfigMock = vi.fn();
const resolveTaskMock = vi.fn();
vi.mock('../src/core/config', () => ({
  loadEvalConfig: (...a: any[]) => loadEvalConfigMock(...a),
  resolveTask: (...a: any[]) => resolveTaskMock(...a),
}));

import { runEvalGroup } from '../src/optimize/evaluate';

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  loadEvalConfigMock.mockResolvedValue({
    version: '1',
    defaults: { agent: 'local-agent', provider: 'local' },
    tasks: [
      { name: 'v1', group: 'validation' },
      { name: 't1', group: 'train' },
      { name: 'v2', group: 'validation' },
    ],
  });
  resolveTaskMock.mockImplementation(async (t: any) => ({
    name: t.name, group: t.group ?? 'train',
    instruction: 'i', graders: [{ type: 'deterministic', run: 'x', weight: 1 }],
    workspace: [], agent: 'gemini', provider: 'local', trials: 1, timeout: 10,
    docker: { base: 'node:20-slim' }, environment: { cpus: 2, memory_mb: 2048 },
  }));
});

const config: any = {
  evalDir: '/proj', trials: { train: 1, validation: 3, test: 5 }, parallel: 1, timeoutSeconds: 600,
};

describe('runEvalGroup', () => {
  it('runs only matching-group tasks and averages pass_rate', async () => {
    runEvalMock
      .mockResolvedValueOnce({ task: 'v1', pass_rate: 0.6, trials: [] })
      .mockResolvedValueOnce({ task: 'v2', pass_rate: 0.8, trials: [] });
    const res = await runEvalGroup(config, 'validation', '/cand', '/reports', {});
    expect(res.group).toBe('validation');
    expect(res.tasks.map(t => t.name)).toEqual(['v1', 'v2']);
    expect(res.score).toBeCloseTo(0.7, 5);
    expect(runEvalMock).toHaveBeenCalledTimes(2);
    // 3 validation trials requested
    expect(runEvalMock.mock.calls[0][4]).toBe(3);
    // skillsPaths is the candidate dir
    expect(runEvalMock.mock.calls[0][2]).toEqual(['/cand']);
  });

  it('records a thrown task as passRate 0 and processFailed', async () => {
    runEvalMock.mockRejectedValueOnce(new Error('docker died')).mockResolvedValueOnce({ task: 'v2', pass_rate: 1, trials: [] });
    const res = await runEvalGroup(config, 'validation', '/cand', '/reports', {});
    expect(res.processFailed).toBe(true);
    expect(res.tasks.find(t => t.name === 'v1')!.passRate).toBe(0);
    expect(res.score).toBeCloseTo(0.5, 5);
  });

  it('returns score 0 with no tasks when the group is empty', async () => {
    const res = await runEvalGroup(config, 'test', '/cand', '/reports', {});
    expect(res.score).toBe(0);
    expect(res.tasks).toEqual([]);
    expect(runEvalMock).not.toHaveBeenCalled();
  });

  it('throws with an ACP-mentioning message when agent is acp but acp.command is missing', async () => {
    resolveTaskMock.mockResolvedValueOnce({
      name: 'v1', group: 'validation',
      instruction: 'i', graders: [], agent: 'acp',
      provider: 'local', trials: 1, timeout: 10,
      workspace: [], docker: { base: 'node:20-slim' },
      environment: { cpus: 2, memory_mb: 2048 },
      // acp.command deliberately absent
    });
    await expect(
      runEvalGroup(config, 'validation', '/cand', '/reports', {}),
    ).rejects.toThrow(/ACP/);
    // createAgent should never have been reached
    const { createAgent: mockCreate } = await import('../src/agents/registry');
    expect(mockCreate).not.toHaveBeenCalled();
  });
});
