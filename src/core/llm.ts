/**
 * Shared LLM text-completion calls used by both the LLM grader and the optimizer.
 *
 * Each provider resolves its own API key from `req.env` (falling back to process.env),
 * issues a single HTTP request, and returns the raw model text. Throws on a missing key
 * or transport error — callers decide how to surface the failure.
 */

export type LLMProvider = 'gemini' | 'anthropic' | 'openai';

export const DEFAULT_MODELS: Record<LLMProvider, string> = {
    gemini: 'gemini-3-flash-preview',
    anthropic: 'claude-sonnet-4-6',
    openai: 'gpt-4o',
};

export interface LLMRequest {
    provider: LLMProvider;
    model: string;
    prompt: string;
    temperature?: number;
    maxTokens?: number;
    env?: Record<string, string>;
}

/**
 * Resolve a value by key. When an explicit env map is provided, use only that
 * map (so callers can pass an empty object to simulate missing keys without
 * touching process.env). When no env map is provided, fall back to process.env.
 */
function resolveEnv(env: Record<string, string> | undefined, key: string): string | undefined {
    if (env !== undefined) {
        return env[key] || undefined;
    }
    return process.env[key] || undefined;
}

export async function callLLM(req: LLMRequest): Promise<string> {
    const temperature = req.temperature ?? 0;
    const maxTokens = req.maxTokens ?? 4096;
    switch (req.provider) {
        case 'gemini':
            return callGemini(req, temperature);
        case 'anthropic':
            return callAnthropic(req, temperature, maxTokens);
        case 'openai':
            return callOpenAI(req, temperature, maxTokens);
        default:
            throw new Error(`Unknown LLM provider: "${req.provider}". Supported: gemini, anthropic, openai`);
    }
}

async function callGemini(req: LLMRequest, temperature: number): Promise<string> {
    const apiKey = resolveEnv(req.env, 'GEMINI_API_KEY');
    if (!apiKey) {
        throw new Error('Missing GEMINI_API_KEY. Set the GEMINI_API_KEY environment variable to use the "gemini" provider.');
    }
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${req.model}:generateContent?key=${apiKey}`;
    let data: any;
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: req.prompt }] }],
                generationConfig: { temperature },
            }),
        });
        data = await response.json();
    } catch (e) {
        throw new Error(`Gemini API error: ${e}`);
    }
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!text) throw new Error(`Failed to parse LLM response: ${JSON.stringify(data).substring(0, 500)}`);
    return text;
}

async function callAnthropic(req: LLMRequest, _temperature: number, maxTokens: number): Promise<string> {
    const apiKey = resolveEnv(req.env, 'ANTHROPIC_API_KEY');
    if (!apiKey) {
        throw new Error('Missing ANTHROPIC_API_KEY. Set the ANTHROPIC_API_KEY environment variable to use the "anthropic" provider.');
    }
    const baseUrl = (resolveEnv(req.env, 'ANTHROPIC_BASE_URL') || 'https://api.anthropic.com/v1').replace(/\/+$/, '');
    let data: any;
    try {
        const response = await fetch(`${baseUrl}/messages`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': apiKey,
                'anthropic-version': '2023-06-01',
            },
            // Note: `temperature` is intentionally omitted — Claude Opus 4.7+/Fable
            // reject sampling params (400). Older models default fine without it.
            body: JSON.stringify({
                model: req.model,
                max_tokens: maxTokens,
                messages: [{ role: 'user', content: req.prompt }],
            }),
        });
        data = await response.json();
    } catch (e) {
        throw new Error(`Anthropic API error: ${e}`);
    }
    const text = data?.content?.[0]?.text || '';
    if (!text) throw new Error(`Failed to parse LLM response: ${JSON.stringify(data).substring(0, 500)}`);
    return text;
}

async function callOpenAI(req: LLMRequest, temperature: number, maxTokens: number): Promise<string> {
    const apiKey = resolveEnv(req.env, 'OPENAI_API_KEY');
    if (!apiKey) {
        throw new Error('Missing OPENAI_API_KEY. Set the OPENAI_API_KEY environment variable to use the "openai" provider.');
    }
    const baseUrl = (resolveEnv(req.env, 'OPENAI_BASE_URL') || 'https://api.openai.com/v1').replace(/\/+$/, '');
    let data: any;
    try {
        const response = await fetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model: req.model,
                temperature,
                max_tokens: maxTokens,
                messages: [{ role: 'user', content: req.prompt }],
            }),
        });
        data = await response.json();
    } catch (e) {
        throw new Error(`OpenAI API error: ${e}`);
    }
    const msg = data?.choices?.[0]?.message;
    const text = msg?.content || msg?.reasoning_content || '';
    if (!text) throw new Error(`Failed to parse LLM response: ${JSON.stringify(data).substring(0, 500)}`);
    return text;
}
