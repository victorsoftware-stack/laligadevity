export interface MatchConsensus {
  totalPredictions: number;
  homeWinPct: number;
  drawPct: number;
  awayWinPct: number;
  homeCount: number;
  drawCount: number;
  awayCount: number;
}

/**
 * Aggregates community prediction percentages without exposing any individual user pick.
 */
export function computeConsensus(
  picks: Array<{ predictedHome: number; predictedAway: number }>,
): MatchConsensus {
  const total = picks.length;
  if (total === 0) {
    return {
      totalPredictions: 0,
      homeWinPct: 0,
      drawPct: 0,
      awayWinPct: 0,
      homeCount: 0,
      drawCount: 0,
      awayCount: 0,
    };
  }

  let homeCount = 0;
  let drawCount = 0;
  let awayCount = 0;

  for (const p of picks) {
    if (p.predictedHome > p.predictedAway) homeCount += 1;
    else if (p.predictedHome < p.predictedAway) awayCount += 1;
    else drawCount += 1;
  }

  const homeWinPct = Math.round((homeCount / total) * 100);
  const drawPct = Math.round((drawCount / total) * 100);
  const awayWinPct = Math.max(0, 100 - homeWinPct - drawPct);

  return {
    totalPredictions: total,
    homeWinPct,
    drawPct,
    awayWinPct,
    homeCount,
    drawCount,
    awayCount,
  };
}
