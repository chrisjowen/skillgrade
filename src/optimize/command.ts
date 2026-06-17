import * as fs from 'fs-extra';
import * as path from 'path';
import { loadEvalConfig } from '../core/config';
import { loadOptimizeConfig } from './config';
import { OptimizerModel } from './optimizer-model';
import { runEvalGroup, buildEnv } from './evaluate';
import { validateCandidate, writeCandidateSkill, cleanupDir } from './workspace';
import { trainGatePasses, decideAcceptance } from './scoring';
import {
    writeOptimizeReport, writeBestSkill, writeCandidateArtifacts, OptimizeReport,
} from './report';
import { buildEvalSummary, buildFailureSummary } from './prompt';
import { CandidateOutcome, EvalGroupResult } from './types';

export interface OptimizeOptions {
    config: string;
    dryRun?: boolean;
    maxIterations?: number;
    candidatesPerIteration?: number;
    output?: string;
    debug?: boolean;
    nowIso?: string;
}

export async function runOptimize(cwd: string, opts: OptimizeOptions): Promise<OptimizeReport> {
    const now = () => opts.nowIso ?? new Date().toISOString();
    const startedAt = now();

    const config = await loadOptimizeConfig(path.resolve(cwd, opts.config));
    if (opts.maxIterations !== undefined) config.optimizer.maxIterations = opts.maxIterations;
    if (opts.candidatesPerIteration !== undefined) config.optimizer.candidatesPerIteration = opts.candidatesPerIteration;
    if (opts.output) config.output.dir = path.resolve(cwd, opts.output);

    await fs.ensureDir(config.output.dir);
    const reportsDir = path.join(config.output.dir, 'work');
    await fs.ensureDir(reportsDir);
    const candidateBase = path.join(config.output.dir, 'candidates');
    await fs.ensureDir(candidateBase);

    const env = buildEnv();
    const originalSkill = await fs.readFile(config.skillPath, 'utf-8');
    const originalSkillDir = path.dirname(config.skillPath);

    // Require at least one validation task — acceptance gates on it (spec §1a).
    const evalConfig = await loadEvalConfig(config.evalDir);
    const hasValidation = evalConfig.tasks.some(t => (t.group ?? 'train') === 'validation');
    if (!hasValidation) {
        throw new Error('optimize requires at least one task with group: validation in eval.yaml');
    }

    // Baseline
    const baselineTrain = await runEvalGroup(config, 'train', originalSkillDir, reportsDir, env);
    const baselineValidation = await runEvalGroup(config, 'validation', originalSkillDir, reportsDir, env);
    console.log(`Baseline:  train ${baselineTrain.score.toFixed(2)}  validation ${baselineValidation.score.toFixed(2)}`);
    if (config.runTestAtBaseline) {
        const baselineTest = await runEvalGroup(config, 'test', originalSkillDir, reportsDir, env);
        console.log(`Baseline:  test ${baselineTest.score.toFixed(2)}`);
    }

    let bestSkill = originalSkill;
    let bestValidation = baselineValidation.score;
    let bestIteration: number | null = null;
    let bestCandidate: number | null = null;

    let latestTrain = baselineTrain;
    let latestValidation = baselineValidation;

    const iterations: OptimizeReport['iterations'] = [];
    const history: string[] = [];

    const model = new OptimizerModel(config.optimizer, env);

    if (!opts.dryRun) {
        for (let iter = 1; iter <= config.optimizer.maxIterations; iter++) {
            console.log(`\nIteration ${iter}:`);
            const failureSummary = buildFailureSummary([latestValidation]);
            const evalSummary = buildEvalSummary({ train: latestTrain, validation: latestValidation }, history);
            const candidates = await model.proposeCandidates(
                { skillText: bestSkill, evalSummary, failureSummary, maxSkillBytes: config.maxSkillBytes },
                config.optimizer.candidatesPerIteration,
            );

            const outcomes: CandidateOutcome[] = [];
            for (let c = 0; c < candidates.length; c++) {
                const candidateNum = c + 1;
                const candidateText = candidates[c].skillText;

                const valid = validateCandidate(candidateText, originalSkill, config.maxSkillBytes);
                if (!valid.ok) {
                    console.log(`  candidate ${candidateNum}: rejected (${valid.reason})`);
                    outcomes.push({ candidate: candidateNum, status: 'rejected', reason: valid.reason });
                    continue;
                }

                const artifacts = await writeCandidateArtifacts(config, iter, candidateNum, {
                    candidateText, originalText: bestSkill,
                });

                const candidateDir = await writeCandidateSkill(candidateBase, `i${iter}-c${candidateNum}`, candidateText);
                try {
                    const trainRes = await runEvalGroup(config, 'train', candidateDir, reportsDir, env);
                    if (!trainGatePasses(trainRes.score, baselineTrain.score, config.acceptance.trainGate)) {
                        console.log(`  candidate ${candidateNum}: train ${trainRes.score.toFixed(2)}  rejected (train regressed)`);
                        outcomes.push({ candidate: candidateNum, status: 'rejected', reason: 'train_score_regressed', trainScore: trainRes.score, ...artifacts });
                        history.push(`iter ${iter} candidate ${candidateNum}: train ${trainRes.score.toFixed(2)} rejected (train regressed)`);
                        continue;
                    }

                    const valRes = await runEvalGroup(config, 'validation', candidateDir, reportsDir, env);
                    const { accepted } = decideAcceptance(valRes.score, bestValidation, config.acceptance.minimumImprovement);
                    if (accepted) {
                        bestSkill = candidateText;
                        bestValidation = valRes.score;
                        bestIteration = iter;
                        bestCandidate = candidateNum;
                        latestTrain = trainRes;
                        latestValidation = valRes;
                        console.log(`  candidate ${candidateNum}: train ${trainRes.score.toFixed(2)}  validation ${valRes.score.toFixed(2)}  accepted`);
                        outcomes.push({ candidate: candidateNum, status: 'accepted', trainScore: trainRes.score, validationScore: valRes.score, ...artifacts });
                        history.push(`iter ${iter} candidate ${candidateNum}: validation ${valRes.score.toFixed(2)} accepted`);
                    } else {
                        console.log(`  candidate ${candidateNum}: train ${trainRes.score.toFixed(2)}  validation ${valRes.score.toFixed(2)}  rejected (insufficient improvement)`);
                        outcomes.push({ candidate: candidateNum, status: 'rejected', reason: 'insufficient_validation_improvement', trainScore: trainRes.score, validationScore: valRes.score, ...artifacts });
                        history.push(`iter ${iter} candidate ${candidateNum}: validation ${valRes.score.toFixed(2)} rejected`);
                    }
                } finally {
                    if (!opts.debug) await cleanupDir(candidateDir);
                }
            }
            iterations.push({ iteration: iter, candidates: outcomes });
        }
    }

    // Final test on the best skill
    let testScore: number | null = null;
    if (!opts.dryRun) {
        const bestDir = await writeCandidateSkill(candidateBase, 'best', bestSkill);
        try {
            const testRes: EvalGroupResult = await runEvalGroup(config, 'test', bestDir, reportsDir, env);
            testScore = testRes.tasks.length ? testRes.score : null;
        } finally {
            if (!opts.debug) await cleanupDir(bestDir);
        }
    }

    const bestSkillPath = await writeBestSkill(config, bestSkill);
    console.log(`\nFinal:  best validation ${bestValidation.toFixed(2)}${testScore !== null ? `  test ${testScore.toFixed(2)}` : ''}`);
    console.log(`        best skill: ${bestSkillPath}`);

    const report: OptimizeReport = {
        config_path: opts.config,
        skill_path: config.skillPath,
        started_at: startedAt,
        finished_at: now(),
        baseline: { train: { score: baselineTrain.score }, validation: { score: baselineValidation.score } },
        best: {
            iteration: bestIteration,
            candidate: bestCandidate,
            validation_score: bestValidation,
            test_score: testScore,
            best_skill_path: bestSkillPath,
        },
        iterations,
    };

    if (config.output.writeReports) {
        await writeOptimizeReport(config, report);
    }
    if (!opts.debug) await cleanupDir(reportsDir);
    return report;
}
