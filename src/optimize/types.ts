import { LLMProvider } from '../core/llm';

export type Group = 'train' | 'validation' | 'test';

export interface OptimizerSettings {
    provider: LLMProvider;
    model: string;
    maxIterations: number;
    candidatesPerIteration: number;
    temperature: number;
}

export interface OptimizeConfig {
    configDir: string;
    skillPath: string;
    evalDir: string;
    optimizer: OptimizerSettings;
    maxSkillBytes: number;
    acceptance: { minimumImprovement: number; trainGate: boolean };
    trials: Record<Group, number>;
    parallel: number;
    timeoutSeconds: number;
    runTestAtBaseline: boolean;
    output: {
        dir: string;
        bestSkill?: string;
        writeCandidateSkills: boolean;
        writeCandidateDiffs: boolean;
        writeReports: boolean;
    };
}

/** Per-task score within a group evaluation. */
export interface TaskScore {
    name: string;
    passRate: number;
    failureDetails: string[];   // condensed grader details from low-scoring trials
}

/** Result of evaluating one group (train/validation/test). */
export interface EvalGroupResult {
    group: Group;
    score: number;          // mean of task passRates (0 if no tasks)
    tasks: TaskScore[];
    processFailed: boolean;  // true if any task threw during eval
}

/** Input to the optimizer model. */
export interface ProposalInput {
    skillText: string;
    evalSummary: string;
    failureSummary: string;
    maxSkillBytes: number;
}

/** One candidate rewrite. */
export interface Candidate {
    skillText: string;
    rationale?: string;
}

/** Per-candidate outcome recorded in the report. */
export interface CandidateOutcome {
    candidate: number;
    status: 'accepted' | 'rejected';
    reason?: string;
    trainScore?: number;
    validationScore?: number;
    skillPath?: string;
    diffPath?: string;
}
