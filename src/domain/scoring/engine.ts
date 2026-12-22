export type OutcomeCategory = "EXACT" | "GOAL_DIFF" | "RESULT" | "MISS" | "PENDING";

export interface ScoringConfig {
  exactScorePoints: number;
  goalDiffPoints: number;
  resultPoints: number;
  featuredBonusPoints: number;
  wildcardMultiplier: number;
  championPoints: number;
  pichichiPoints: number;
  lockMinutesBeforeKickoff: number;
}

export const DEFAULT_SCORING_CONFIG: ScoringConfig = {
  exactScorePoints: 5,
  goalDiffPoints: 3,
  resultPoints: 2,
  featuredBonusPoints: 2,
  wildcardMultiplier: 2,
  championPoints: 25,
  pichichiPoints: 15,
  lockMinutesBeforeKickoff: 5,
};

export interface ScoreMatchInput {
  predictedHome: number;
  predictedAway: number;
  actualHome: number | null;
  actualAway: number | null;
  isWildcard: boolean;
  isFeatured: boolean;
  matchStatus: "SCHEDULED" | "LIVE" | "FINISHED" | "POSTPONED" | "CANCELLED";
}

export interface ScoreMatchResult {
  points: number;
  basePoints: number;
  featuredBonus: number;
  multiplier: number;
  outcomeCategory: OutcomeCategory;
  goalError: number | null;
}

export function getMatchResultSign(home: number, away: number): "HOME" | "DRAW" | "AWAY" {
  if (home > away) return "HOME";
  if (home < away) return "AWAY";
  return "DRAW";
}

/**
 * Pure, deterministic scoring function for a single prediction.
 * Never depends on system clock or external state.
 */
export function scorePrediction(
  input: ScoreMatchInput,
  config: ScoringConfig = DEFAULT_SCORING_CONFIG,
): ScoreMatchResult {
  if (
    input.matchStatus !== "FINISHED" ||
    input.actualHome === null ||
    input.actualAway === null
  ) {
    return {
      points: 0,
      basePoints: 0,
      featuredBonus: 0,
      multiplier: 1,
      outcomeCategory: "PENDING",
      goalError: null,
    };
  }

  const predSign = getMatchResultSign(input.predictedHome, input.predictedAway);
  const actualSign = getMatchResultSign(input.actualHome, input.actualAway);
  const predDiff = input.predictedHome - input.predictedAway;
  const actualDiff = input.actualHome - input.actualAway;
  const goalError =
    Math.abs(input.predictedHome - input.actualHome) +
    Math.abs(input.predictedAway - input.actualAway);

  let outcomeCategory: OutcomeCategory = "MISS";
  let basePoints = 0;

  if (
    input.predictedHome === input.actualHome &&
    input.predictedAway === input.actualAway
  ) {
    outcomeCategory = "EXACT";
    basePoints = config.exactScorePoints;
  } else if (predSign === actualSign && predDiff === actualDiff) {
    outcomeCategory = "GOAL_DIFF";
    basePoints = config.goalDiffPoints;
  } else if (predSign === actualSign) {
    outcomeCategory = "RESULT";
    basePoints = config.resultPoints;
  }

  const featuredBonus =
    outcomeCategory !== "MISS" && input.isFeatured ? config.featuredBonusPoints : 0;
  const multiplier = input.isWildcard ? config.wildcardMultiplier : 1;
  const points = (basePoints + featuredBonus) * multiplier;

  return {
    points,
    basePoints,
    featuredBonus,
    multiplier,
    outcomeCategory,
    goalError,
  };
}

/**
 * Server-side lock check using explicit UTC timestamps.
 */
export function isMatchLocked(
  kickoffAt: Date,
  status: "SCHEDULED" | "LIVE" | "FINISHED" | "POSTPONED" | "CANCELLED",
  nowUtc: Date,
  lockMinutesBeforeKickoff: number = DEFAULT_SCORING_CONFIG.lockMinutesBeforeKickoff,
): boolean {
  if (status === "LIVE" || status === "FINISHED" || status === "CANCELLED") {
    return true;
  }
  const lockAtMs = kickoffAt.getTime() - lockMinutesBeforeKickoff * 60_000;
  return nowUtc.getTime() >= lockAtMs;
}

/**
 * Other users' predictions become visible strictly at or after kickoff (or when live/finished).
 */
export function arePredictionsPublic(
  kickoffAt: Date,
  status: "SCHEDULED" | "LIVE" | "FINISHED" | "POSTPONED" | "CANCELLED",
  nowUtc: Date,
): boolean {
  if (status === "LIVE" || status === "FINISHED") return true;
  if (status === "POSTPONED" || status === "CANCELLED") return false;
  return nowUtc.getTime() >= kickoffAt.getTime();
}

export interface RankingCandidate {
  userId: string;
  username: string;
  totalPoints: number;
  matchdayPoints: number;
  exactHits: number;
  diffHits: number;
  resultHits: number;
  totalGoalError: number;
}

export interface RankedEntry extends RankingCandidate {
  rankPosition: number;
}

/**
 * Deterministic tie-breaker comparator:
 * 1. totalPoints DESC
 * 2. exactHits DESC
 * 3. diffHits DESC
 * 4. resultHits DESC
 * 5. totalGoalError ASC
 * 6. username ASC
 */
export function compareRankingCandidates(a: RankingCandidate, b: RankingCandidate): number {
  if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
  if (b.exactHits !== a.exactHits) return b.exactHits - a.exactHits;
  if (b.diffHits !== a.diffHits) return b.diffHits - a.diffHits;
  if (b.resultHits !== a.resultHits) return b.resultHits - a.resultHits;
  if (a.totalGoalError !== b.totalGoalError) return a.totalGoalError - b.totalGoalError;
  return a.username.localeCompare(b.username, "es");
}

export function rankLeaderboard(candidates: RankingCandidate[]): RankedEntry[] {
  const sorted = [...candidates].sort(compareRankingCandidates);
  return sorted.map((entry, idx) => ({
    ...entry,
    rankPosition: idx + 1,
  }));
}

export type BadgeCode =
  | "SNIPER"
  | "STREAK_5"
  | "MATCHDAY_KING"
  | "CLASICO_ORACLE"
  | "WILDCARD_MASTER";

export interface BadgeAwardInput {
  matchdayNumber: number;
  userId: string;
  username: string;
  matchdayPoints: number;
  matchdayExactHits: number;
  hitFeaturedExact: boolean;
  hitWildcardExact: boolean;
  maxConsecutiveResultHits: number;
  isMatchdayWinner: boolean;
}

export interface AwardedBadge {
  userId: string;
  badgeCode: BadgeCode;
  matchdayNumber: number;
  metadata: Record<string, number | string | boolean>;
}

/**
 * Evaluates gamification badges for a user in a finished matchday.
 */
export function evaluateBadgesForMatchday(input: BadgeAwardInput): AwardedBadge[] {
  const badges: AwardedBadge[] = [];

  if (input.matchdayExactHits >= 2) {
    badges.push({
      userId: input.userId,
      badgeCode: "SNIPER",
      matchdayNumber: input.matchdayNumber,
      metadata: { exactHits: input.matchdayExactHits },
    });
  }

  if (input.maxConsecutiveResultHits >= 5) {
    badges.push({
      userId: input.userId,
      badgeCode: "STREAK_5",
      matchdayNumber: input.matchdayNumber,
      metadata: { streak: input.maxConsecutiveResultHits },
    });
  }

  if (input.isMatchdayWinner && input.matchdayPoints > 0) {
    badges.push({
      userId: input.userId,
      badgeCode: "MATCHDAY_KING",
      matchdayNumber: input.matchdayNumber,
      metadata: { points: input.matchdayPoints },
    });
  }

  if (input.hitFeaturedExact) {
    badges.push({
      userId: input.userId,
      badgeCode: "CLASICO_ORACLE",
      matchdayNumber: input.matchdayNumber,
      metadata: { featured: true },
    });
  }

  if (input.hitWildcardExact) {
    badges.push({
      userId: input.userId,
      badgeCode: "WILDCARD_MASTER",
      matchdayNumber: input.matchdayNumber,
      metadata: { wildcard: true },
    });
  }

  return badges;
}
