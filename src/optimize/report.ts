import * as fs from 'fs-extra';
import * as path from 'path';
import { createTwoFilesPatch } from 'diff';
import { OptimizeConfig, CandidateOutcome } from './types';

export interface OptimizeReport {
    config_path: string;
    skill_path: string;
    started_at: string;
    finished_at: string;
    baseline: { train: { score: number }; validation: { score: number } };
    best: {
        iteration: number | null;
        candidate: number | null;
        validation_score: number;
        test_score: number | null;
        best_skill_path: string;
    };
    iterations: Array<{ iteration: number; candidates: CandidateOutcome[] }>;
}

export function makeDiff(original: string, candidate: string): string {
    return createTwoFilesPatch('SKILL.md', 'SKILL.md', original, candidate, 'original', 'candidate');
}

export async function writeOptimizeReport(config: OptimizeConfig, report: OptimizeReport): Promise<void> {
    await fs.ensureDir(config.output.dir);
    await fs.writeFile(
        path.join(config.output.dir, 'optimize-report.json'),
        JSON.stringify(report, null, 2),
    );
}

export async function writeBestSkill(config: OptimizeConfig, bestSkillText: string): Promise<string> {
    await fs.ensureDir(config.output.dir);
    const primary = path.join(config.output.dir, 'best.SKILL.md');
    await fs.writeFile(primary, bestSkillText);
    if (config.output.bestSkill) {
        await fs.ensureDir(path.dirname(config.output.bestSkill));
        await fs.writeFile(config.output.bestSkill, bestSkillText);
    }
    return primary;
}

export async function writeCandidateArtifacts(
    config: OptimizeConfig,
    iteration: number,
    candidateNum: number,
    opts: { candidateText: string; originalText: string },
): Promise<{ skillPath?: string; diffPath?: string }> {
    const dir = path.join(
        config.output.dir,
        'iterations',
        String(iteration).padStart(3, '0'),
        `candidate-${String(candidateNum).padStart(3, '0')}`,
    );
    const result: { skillPath?: string; diffPath?: string } = {};
    if (config.output.writeCandidateSkills) {
        await fs.ensureDir(dir);
        result.skillPath = path.join(dir, 'candidate.SKILL.md');
        await fs.writeFile(result.skillPath, opts.candidateText);
    }
    if (config.output.writeCandidateDiffs) {
        await fs.ensureDir(dir);
        result.diffPath = path.join(dir, 'patch.diff');
        await fs.writeFile(result.diffPath, makeDiff(opts.originalText, opts.candidateText));
    }
    return result;
}
