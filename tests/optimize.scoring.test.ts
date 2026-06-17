import { describe, it, expect } from 'vitest';
import { trainGatePasses, decideAcceptance } from '../src/optimize/scoring';

describe('trainGatePasses', () => {
  it('always passes when the gate is disabled', () => {
    expect(trainGatePasses(0.1, 0.9, false)).toBe(true);
  });
  it('passes when train score >= baseline', () => {
    expect(trainGatePasses(0.72, 0.72, true)).toBe(true);
    expect(trainGatePasses(0.8, 0.72, true)).toBe(true);
  });
  it('fails when train score regressed', () => {
    expect(trainGatePasses(0.6, 0.72, true)).toBe(false);
  });
});

describe('decideAcceptance', () => {
  it('accepts when improvement meets the minimum', () => {
    expect(decideAcceptance(0.74, 0.72, 0.02)).toEqual({ accepted: true, improvement: expect.closeTo(0.02, 5) });
  });
  it('rejects when improvement is below the minimum', () => {
    const r = decideAcceptance(0.73, 0.72, 0.02);
    expect(r.accepted).toBe(false);
  });
  it('rejects a regression', () => {
    expect(decideAcceptance(0.5, 0.72, 0.02).accepted).toBe(false);
  });
});
