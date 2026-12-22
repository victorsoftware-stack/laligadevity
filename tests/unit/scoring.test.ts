import { describe, expect, it } from "vitest";
import {
  arePredictionsPublic,
  DEFAULT_SCORING_CONFIG,
  evaluateBadgesForMatchday,
  isMatchLocked,
  rankLeaderboard,
  scorePrediction,
} from "@/domain/scoring/engine";

describe("Scoring Engine", () => {
  it("awards 5 points for exact score", () => {
    const res = scorePrediction({
      predictedHome: 2,
      predictedAway: 1,
      actualHome: 2,
      actualAway: 1,
      isWildcard: false,
      isFeatured: false,
      matchStatus: "FINISHED",
    });
    expect(res.outcomeCategory).toBe("EXACT");
    expect(res.points).toBe(5);
    expect(res.goalError).toBe(0);
  });

  it("awards 3 points for right result + exact goal difference", () => {
    const res = scorePrediction({
      predictedHome: 3,
      predictedAway: 1,
      actualHome: 2,
      actualAway: 0,
      isWildcard: false,
      isFeatured: false,
      matchStatus: "FINISHED",
    });
    expect(res.outcomeCategory).toBe("GOAL_DIFF");
    expect(res.points).toBe(3);
    expect(res.goalError).toBe(2);
  });

  it("awards 2 points for right 1X2 result only", () => {
    const res = scorePrediction({
      predictedHome: 4,
      predictedAway: 0,
      actualHome: 2,
      actualAway: 1,
      isWildcard: false,
      isFeatured: false,
      matchStatus: "FINISHED",
    });
    expect(res.outcomeCategory).toBe("RESULT");
    expect(res.points).toBe(2);
    expect(res.goalError).toBe(3);
  });

  it("applies featured bonus (+2) and wildcard multiplier (x2)", () => {
    const res = scorePrediction({
      predictedHome: 2,
      predictedAway: 1,
      actualHome: 2,
      actualAway: 1,
      isWildcard: true,
      isFeatured: true,
      matchStatus: "FINISHED",
    });
    // (5 + 2) * 2 = 14
    expect(res.points).toBe(14);
  });

  it("does not award featured bonus on a miss", () => {
    const res = scorePrediction({
      predictedHome: 0,
      predictedAway: 2,
      actualHome: 3,
      actualAway: 0,
      isWildcard: true,
      isFeatured: true,
      matchStatus: "FINISHED",
    });
    expect(res.outcomeCategory).toBe("MISS");
    expect(res.points).toBe(0);
  });

  it("returns PENDING and 0 points if match is not finished", () => {
    const res = scorePrediction({
      predictedHome: 2,
      predictedAway: 1,
      actualHome: 2,
      actualAway: 1,
      isWildcard: true,
      isFeatured: true,
      matchStatus: "LIVE",
    });
    expect(res.outcomeCategory).toBe("PENDING");
    expect(res.points).toBe(0);
  });

  it("enforces UTC lock 5 minutes before kickoff", () => {
    const kickoff = new Date("2026-10-01T20:00:00Z");
    const openAt = new Date("2026-10-01T19:54:59Z");
    const closedAt = new Date("2026-10-01T19:55:00Z");

    expect(
      isMatchLocked(kickoff, "SCHEDULED", openAt, DEFAULT_SCORING_CONFIG.lockMinutesBeforeKickoff),
    ).toBe(false);
    expect(
      isMatchLocked(kickoff, "SCHEDULED", closedAt, DEFAULT_SCORING_CONFIG.lockMinutesBeforeKickoff),
    ).toBe(true);
    expect(isMatchLocked(kickoff, "FINISHED", openAt)).toBe(true);
  });

  it("hides other users' predictions until kickoff UTC", () => {
    const kickoff = new Date("2026-10-01T20:00:00Z");
    expect(arePredictionsPublic(kickoff, "SCHEDULED", new Date("2026-10-01T19:59:59Z"))).toBe(
      false,
    );
    expect(arePredictionsPublic(kickoff, "SCHEDULED", new Date("2026-10-01T20:00:00Z"))).toBe(
      true,
    );
    expect(arePredictionsPublic(kickoff, "POSTPONED", new Date("2026-10-02T20:00:00Z"))).toBe(
      false,
    );
  });

  it("ranks deterministically using tie-breaker cascade", () => {
    const ranked = rankLeaderboard([
      {
        userId: "a",
        username: "alpha",
        totalPoints: 20,
        matchdayPoints: 10,
        exactHits: 2,
        diffHits: 1,
        resultHits: 2,
        totalGoalError: 5,
      },
      {
        userId: "b",
        username: "bravo",
        totalPoints: 20,
        matchdayPoints: 10,
        exactHits: 3,
        diffHits: 0,
        resultHits: 2,
        totalGoalError: 8,
      },
    ]);
    expect(ranked[0]?.username).toBe("bravo");
    expect(ranked[0]?.rankPosition).toBe(1);
    expect(ranked[1]?.rankPosition).toBe(2);
  });

  it("awards badges accurately", () => {
    const badges = evaluateBadgesForMatchday({
      matchdayNumber: 3,
      userId: "u1",
      username: "carlos",
      matchdayPoints: 22,
      matchdayExactHits: 2,
      hitFeaturedExact: true,
      hitWildcardExact: true,
      maxConsecutiveResultHits: 5,
      isMatchdayWinner: true,
    });
    const codes = badges.map((b) => b.badgeCode);
    expect(codes).toContain("SNIPER");
    expect(codes).toContain("STREAK_5");
    expect(codes).toContain("MATCHDAY_KING");
    expect(codes).toContain("CLASICO_ORACLE");
    expect(codes).toContain("WILDCARD_MASTER");
  });
});
