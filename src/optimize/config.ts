import * as fs from 'fs-extra';
import * as path from 'path';
import { DEFAULT_MODELS, LLMProvider } from '../core/llm';
import { OptimizeConfig, Group } from './types';

const VALID_PROVIDERS: LLMProvider[] = ['gemini', 'anthropic', 'openai'];

export async function loadOptimizeConfig(configPath: string): Promise<OptimizeConfig> {
    const absConfig = path.resolve(configPath);
    if (!await fs.pathExists(absConfig)) {
        throw new Error(`optimize config not found: ${absConfig}`);
    }

    let yaml: any;
    try {
        yaml = require('js-yaml');
    } catch {
        throw new Error('js-yaml is required. Run: npm install js-yaml');
    }

    let raw: any;
    try {
        raw = yaml.load(await fs.readFile(absConfig, 'utf-8'));
    } catch (e) {
        throw new Error(`Invalid optimize.yaml: ${e}`);
    }
    if (!raw || typeof raw !== 'object') {
        throw new Error('optimize.yaml must be a YAML object');
    }

    const configDir = path.dirname(absConfig);
    const resolve = (p: string) => path.resolve(configDir, p);

    if (!raw.skill?.path) throw new Error('optimize.yaml: skill.path is required');
    if (!raw.eval) throw new Error('optimize.yaml: eval is required');

    const skillPath = resolve(raw.skill.path);
    if (!await fs.pathExists(skillPath)) {
        throw new Error(`SKILL.md not found: ${skillPath}`);
    }

    const evalPath = resolve(raw.eval);
    if (!await fs.pathExists(evalPath)) {
        throw new Error(`eval.yaml not found: ${evalPath}`);
    }
    const evalStat = await fs.stat(evalPath);
    const evalDir = evalStat.isDirectory() ? evalPath : path.dirname(evalPath);

    const provider = (raw.optimizer?.provider || 'anthropic') as LLMProvider;
    if (!VALID_PROVIDERS.includes(provider)) {
        throw new Error(`optimize.yaml: optimizer.provider must be one of ${VALID_PROVIDERS.join(', ')}, got "${provider}"`);
    }

    const trialsRaw = raw.execution?.trials || {};
    const trials: Record<Group, number> = {
        train: trialsRaw.train ?? 1,
        validation: trialsRaw.validation ?? 3,
        test: trialsRaw.test ?? 5,
    };

    const outDir = resolve(raw.output?.dir || './.skillgrade/optimize');

    return {
        configDir,
        skillPath,
        evalDir,
        optimizer: {
            provider,
            model: raw.optimizer?.model || DEFAULT_MODELS[provider],
            maxIterations: raw.optimizer?.max_iterations ?? 5,
            candidatesPerIteration: raw.optimizer?.candidates_per_iteration ?? 2,
            temperature: raw.optimizer?.temperature ?? 0.4,
        },
        maxSkillBytes: raw.mutation?.max_skill_bytes ?? 20000,
        acceptance: {
            minimumImprovement: raw.acceptance?.minimum_improvement ?? 0.02,
            trainGate: raw.acceptance?.train_gate ?? true,
        },
        trials,
        parallel: raw.execution?.parallel ?? 1,
        timeoutSeconds: raw.execution?.timeout_seconds ?? 600,
        runTestAtBaseline: raw.execution?.run_test_at_baseline ?? false,
        output: {
            dir: outDir,
            bestSkill: raw.output?.best_skill ? resolve(raw.output.best_skill) : undefined,
            writeCandidateSkills: raw.output?.write_candidate_skills ?? true,
            writeCandidateDiffs: raw.output?.write_candidate_diffs ?? true,
            writeReports: raw.output?.write_reports ?? true,
        },
    };
}
