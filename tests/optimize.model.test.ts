import { describe, it, expect, vi, afterEach } from 'vitest';

vi.mock('../src/core/llm', () => ({
  callLLM: vi.fn(),
  DEFAULT_MODELS: { gemini: 'g', anthropic: 'a', openai: 'o' },
}));

import { callLLM } from '../src/core/llm';
import { OptimizerModel } from '../src/optimize/optimizer-model';

const mockCall = vi.mocked(callLLM);
afterEach(() => vi.resetAllMocks());

const settings = { provider: 'anthropic' as const, model: 'm', maxIterations: 1, candidatesPerIteration: 2, temperature: 0.4 };
const input = { skillText: 's', evalSummary: 'e', failureSummary: 'f', maxSkillBytes: 20000 };

describe('OptimizerModel.proposeCandidates', () => {
  it('returns one candidate per successful call, stripping fences', async () => {
    mockCall.mockResolvedValueOnce('```md\n# A\n```').mockResolvedValueOnce('# B');
    const model = new OptimizerModel(settings);
    const out = await model.proposeCandidates(input, 2);
    expect(out.map(c => c.skillText)).toEqual(['# A', '# B']);
    expect(mockCall).toHaveBeenCalledTimes(2);
  });

  it('skips calls that throw and calls that return empty', async () => {
    mockCall.mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce('   ');
    const model = new OptimizerModel(settings);
    const out = await model.proposeCandidates(input, 2);
    expect(out).toEqual([]);
  });
});
