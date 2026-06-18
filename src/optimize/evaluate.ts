import * as fs from 'fs-extra';
import * as path from 'path';
import { loadEvalConfig, resolveTask } from '../core/config';
import { prepareTempTaskDir } from '../commands/run';
import { EvalRunner, EvalRunOptions } from '../evalRunner';
import { createAgent, AgentConfig } from '../agents/registry';
import { DockerProvider } from '../providers/docker';
import { LocalProvider } from '../providers/local';
import { GraderResult } from '../types';
import { OptimizeConfig, Group, EvalGroupResult, TaskScore } from './types';

export function buildEnv(): Record<string, string> {
    const env: Record<string, string> = {};
    if (process.env.GEMINI_API_KEY) env.GEMINI_API_KEY = process.env.GEMINI_API_KEY;
    if (process.env.ANTHROPIC_API_KEY) env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;
    if (process.env.OPENAI_API_KEY) env.OPENAI_API_KEY = process.env.OPENAI_API_KEY;
    return env;
}

/** Pull condensed failure details from a report's low-scoring trials. */
function extractFailureDetails(trials: Array<{ reward: number; grader_results: GraderResult[] }>): string[] {
    const details: string[] = [];
    for (const t of trials) {
        if (t.reward >= 0.5) continue;
        for (const g of t.grader_results) {
            if (g.score < 0.5 && g.details) details.push(`${g.grader_type}: ${g.details}`);
        }
    }
    return details;
}

export async function runEvalGroup(
    config: OptimizeConfig,
    group: Group,
    candidateSkillDir: string,
    reportsDir: string,
    env: Record<string, string>,
): Promise<EvalGroupResult> {
    const evalConfig = await loadEvalConfig(config.evalDir);
    const tasksInGroup = evalConfig.tasks.filter(t => (t.group ?? 'train') === group);

    if (tasksInGroup.length === 0) {
        return { group, score: 0, tasks: [], processFailed: false };
    }

    const providerName = evalConfig.defaults.provider;
    const provider = providerName === 'docker' ? new DockerProvider() : new LocalProvider();

    const taskScores: TaskScore[] = [];
    let processFailed = false;

    for (const taskDef of tasksInGroup) {
        const resolved = await resolveTask(taskDef, evalConfig.defaults, config.evalDir);

        // Build AgentConfig mirroring run.ts — a missing ACP command is a
        // config error so we construct the agent BEFORE the try block so the
        // throw propagates up to the caller rather than being swallowed as a
        // per-task process failure.
        const agentConfig: AgentConfig = {};
        if (resolved.agent_model) {
            agentConfig.model = resolved.agent_model;
        }
        if (resolved.agent === 'acp') {
            if (!resolved.acp?.command) {
                throw new Error('ACP agent requires a command. Set acp.command in eval.yaml');
            }
            agentConfig.acp = {
                command: resolved.acp.command,
                env: resolved.acp.env,
                apiKey: env.GEMINI_API_KEY || env.ANTHROPIC_API_KEY || env.OPENAI_API_KEY,
            };
        }
        const agent = createAgent(resolved.agent, agentConfig);
        const tmpTaskDir = path.join(reportsDir, 'tmp', group, resolved.name);

        try {
            await prepareTempTaskDir(resolved, config.evalDir, tmpTaskDir);
            const evalOpts: EvalRunOptions = {
                instruction: resolved.instruction,
                graders: resolved.graders,
                timeoutSec: resolved.timeout,
                graderModel: resolved.grader_model,
                graderProvider: resolved.grader_provider,
                environment: resolved.environment,
            };
            const runner = new EvalRunner(provider, reportsDir);
            const report = await runner.runEval(
                agent, tmpTaskDir, [candidateSkillDir], evalOpts,
                config.trials[group], env, config.parallel,
            );
            taskScores.push({
                name: resolved.name,
                passRate: report.pass_rate,
                failureDetails: extractFailureDetails(report.trials),
            });
        } catch (e) {
            processFailed = true;
            taskScores.push({
                name: resolved.name,
                passRate: 0,
                failureDetails: [`process_failed: ${e instanceof Error ? e.message : e}`],
            });
        } finally {
            await fs.remove(tmpTaskDir).catch(() => { /* ignore */ });
        }
    }

    const score = taskScores.length
        ? taskScores.reduce((s, t) => s + t.passRate, 0) / taskScores.length
        : 0;

    return { group, score, tasks: taskScores, processFailed };
}
