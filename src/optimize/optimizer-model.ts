import { callLLM } from '../core/llm';
import { OptimizerSettings, ProposalInput, Candidate } from './types';
import { buildProposalPrompt, stripCodeFences } from './prompt';

export class OptimizerModel {
    constructor(
        private settings: OptimizerSettings,
        private env?: Record<string, string>,
    ) {}

    async proposeCandidates(input: ProposalInput, n: number): Promise<Candidate[]> {
        const prompt = buildProposalPrompt(input);
        const candidates: Candidate[] = [];
        for (let i = 0; i < n; i++) {
            try {
                const text = await callLLM({
                    provider: this.settings.provider,
                    model: this.settings.model,
                    prompt,
                    temperature: this.settings.temperature,
                    maxTokens: 8192,
                    env: this.env,
                });
                const skillText = stripCodeFences(text);
                if (skillText) candidates.push({ skillText });
            } catch {
                // Skip a failed proposal; the loop continues with whatever succeeded.
            }
        }
        return candidates;
    }
}
