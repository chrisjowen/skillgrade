import { describe, it, expect, afterEach } from 'vitest';
import { callLLM, DEFAULT_MODELS } from '../src/core/llm';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; });

describe('callLLM', () => {
  it('exposes default models for all three providers', () => {
    expect(DEFAULT_MODELS.gemini).toBeTruthy();
    expect(DEFAULT_MODELS.anthropic).toBeTruthy();
    expect(DEFAULT_MODELS.openai).toBeTruthy();
  });

  it('throws with the env var name when the key is missing (gemini)', async () => {
    await expect(callLLM({
      provider: 'gemini', model: 'm', prompt: 'hi', env: {},
    })).rejects.toThrow('GEMINI_API_KEY');
  });

  it('throws with the env var name when the key is missing (anthropic)', async () => {
    await expect(callLLM({
      provider: 'anthropic', model: 'm', prompt: 'hi', env: {},
    })).rejects.toThrow('ANTHROPIC_API_KEY');
  });

  it('throws with the env var name when the key is missing (openai)', async () => {
    await expect(callLLM({
      provider: 'openai', model: 'm', prompt: 'hi', env: {},
    })).rejects.toThrow('OPENAI_API_KEY');
  });

  it('returns text from a gemini response', async () => {
    globalThis.fetch = (async () => ({
      json: async () => ({ candidates: [{ content: { parts: [{ text: 'hello' }] } }] }),
    })) as any;
    const out = await callLLM({ provider: 'gemini', model: 'm', prompt: 'p', env: { GEMINI_API_KEY: 'k' } });
    expect(out).toBe('hello');
  });

  it('returns text from an anthropic response', async () => {
    globalThis.fetch = (async () => ({
      json: async () => ({ content: [{ text: 'claude-text' }] }),
    })) as any;
    const out = await callLLM({ provider: 'anthropic', model: 'm', prompt: 'p', env: { ANTHROPIC_API_KEY: 'k' } });
    expect(out).toBe('claude-text');
  });

  it('returns text from an openai response', async () => {
    globalThis.fetch = (async () => ({
      json: async () => ({ choices: [{ message: { content: 'gpt-text' } }] }),
    })) as any;
    const out = await callLLM({ provider: 'openai', model: 'm', prompt: 'p', env: { OPENAI_API_KEY: 'k' } });
    expect(out).toBe('gpt-text');
  });
});
