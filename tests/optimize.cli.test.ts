import { describe, it, expect, vi, beforeEach } from 'vitest';

const runOptimizeMock = vi.fn().mockResolvedValue({});
vi.mock('../src/optimize/command', () => ({ runOptimize: (...a: any[]) => runOptimizeMock(...a) }));
// Stub the other command modules so importing skillgrade.ts is cheap.
vi.mock('../src/commands/init', () => ({ runInit: vi.fn() }));
vi.mock('../src/commands/run', () => ({ runEvals: vi.fn() }));
vi.mock('../src/commands/preview', () => ({ runPreview: vi.fn() }));

import { dispatch } from '../src/skillgrade';

beforeEach(() => vi.clearAllMocks());

describe('dispatch optimize', () => {
  it('routes optimize with parsed flags', async () => {
    await dispatch(['optimize', '--config=optimize.yaml', '--max-iterations=3', '--dry-run'], '/proj');
    expect(runOptimizeMock).toHaveBeenCalledTimes(1);
    const [cwd, opts] = runOptimizeMock.mock.calls[0];
    expect(cwd).toBe('/proj');
    expect(opts.config).toBe('optimize.yaml');
    expect(opts.maxIterations).toBe(3);
    expect(opts.dryRun).toBe(true);
  });

  it('throws a helpful error when --config is missing', async () => {
    await expect(dispatch(['optimize'], '/proj')).rejects.toThrow('--config');
  });
});
