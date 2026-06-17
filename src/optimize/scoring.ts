export function trainGatePasses(trainScore: number, baselineTrainScore: number, trainGate: boolean): boolean {
    if (!trainGate) return true;
    return trainScore >= baselineTrainScore;
}

export function decideAcceptance(
    validationScore: number,
    bestValidationScore: number,
    minimumImprovement: number,
): { accepted: boolean; improvement: number } {
    const improvement = validationScore - bestValidationScore;
    return { accepted: improvement >= minimumImprovement, improvement };
}
