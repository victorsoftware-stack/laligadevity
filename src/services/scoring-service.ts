import { eq } from "drizzle-orm";
import { getTxDb } from "@/db";
import {
  auditLogs,
  leaderboardSnapshots,
  matchdays,
  matches,
  predictions,
  seasons,
  seasonSpecialPredictions,
  userBadges,
  users,
} from "@/db/schema";
import {
  DEFAULT_SCORING_CONFIG,
  evaluateBadgesForMatchday,
  rankLeaderboard,
  scorePrediction,
  type RankingCandidate,
} from "@/domain/scoring/engine";

/**
 * Atomically recalculates ALL prediction points, season specials, leaderboard snapshots
 * (for matchday-by-matchday position evolution), and gamification badges for a season.
 * Fully idempotent: running it multiple times yields identical results with zero duplicates.
 */
export async function recalculateSeason(
  seasonId: string,
  actorUserId: string | null,
  reason = "manual_recalculation",
): Promise<{ updatedPredictions: number; snapshotsWritten: number; badgesAwarded: number }> {
  const txDb = getTxDb();

  return txDb.transaction(async (tx) => {
    const [season] = await tx
      .select()
      .from(seasons)
      .where(eq(seasons.id, seasonId))
      .limit(1);

    if (!season) {
      throw new Error(`Season ${seasonId} not found`);
    }

    const config = season.scoringConfig ?? DEFAULT_SCORING_CONFIG;

    const allMatchdays = await tx
      .select()
      .from(matchdays)
      .where(eq(matchdays.seasonId, seasonId));
    const mdById = new Map(allMatchdays.map((m) => [m.id, m]));
    const sortedMatchdays = [...allMatchdays].sort((a, b) => a.number - b.number);

    const allMatches = await tx
      .select()
      .from(matches)
      .where(eq(matches.seasonId, seasonId));
    const matchById = new Map(allMatches.map((m) => [m.id, m]));

    // Update matchday statuses deterministically based on match statuses
    for (const md of sortedMatchdays) {
      const mdMatches = allMatches.filter((m) => m.matchdayId === md.id);
      if (mdMatches.length === 0) continue;

      const allDone = mdMatches.every(
        (m) => m.status === "FINISHED" || m.status === "CANCELLED",
      );
      const anyActive = mdMatches.some(
        (m) => m.status === "LIVE" || m.status === "FINISHED",
      );
      const computedStatus = allDone ? "FINISHED" : anyActive ? "LIVE" : "UPCOMING";

      if (md.status !== computedStatus) {
        await tx
          .update(matchdays)
          .set({ status: computedStatus })
          .where(eq(matchdays.id, md.id));
        md.status = computedStatus;
      }
    }

    const allPredictions = await tx
      .select()
      .from(predictions)
      .where(eq(predictions.seasonId, seasonId));

    // 1. Score every prediction deterministically
    let updatedPredictions = 0;
    const scoredPreds = allPredictions.map((pred) => {
      const match = matchById.get(pred.matchId);
      if (!match) {
        return {
          ...pred,
          pointsAwarded: 0,
          outcomeCategory: "PENDING" as const,
          goalError: null as number | null,
          matchKickoffMs: 0,
          isFeatured: false,
        };
      }

      const result = scorePrediction(
        {
          predictedHome: pred.predictedHome,
          predictedAway: pred.predictedAway,
          actualHome: match.homeScore,
          actualAway: match.awayScore,
          isWildcard: pred.isWildcard,
          isFeatured: match.isFeatured,
          matchStatus: match.status,
        },
        config,
      );

      return {
        ...pred,
        pointsAwarded: result.points,
        outcomeCategory: result.outcomeCategory,
        goalError: result.goalError,
        matchKickoffMs: match.kickoffAt.getTime(),
        isFeatured: match.isFeatured,
        changed:
          pred.pointsAwarded !== result.points ||
          pred.outcomeCategory !== result.outcomeCategory ||
          pred.goalError !== result.goalError,
      };
    });

    for (const p of scoredPreds) {
      if ("changed" in p && p.changed) {
        await tx
          .update(predictions)
          .set({
            pointsAwarded: p.pointsAwarded,
            outcomeCategory: p.outcomeCategory,
            goalError: p.goalError,
            updatedAt: new Date(),
          })
          .where(eq(predictions.id, p.id));
        updatedPredictions += 1;
      }
    }

    // 2. Score season special predictions (Champion & Pichichi)
    const specials = await tx
      .select()
      .from(seasonSpecialPredictions)
      .where(eq(seasonSpecialPredictions.seasonId, seasonId));

    const specialPointsByUser = new Map<string, number>();
    for (const sp of specials) {
      const champPts =
        season.officialChampionTeamId &&
        sp.predictedChampionTeamId === season.officialChampionTeamId
          ? config.championPoints
          : 0;
      const pichichiPts =
        season.officialPichichiName &&
        sp.predictedPichichiName &&
        sp.predictedPichichiName.trim().toLowerCase() ===
          season.officialPichichiName.trim().toLowerCase()
          ? config.pichichiPoints
          : 0;

      if (sp.championPoints !== champPts || sp.pichichiPoints !== pichichiPts) {
        await tx
          .update(seasonSpecialPredictions)
          .set({
            championPoints: champPts,
            pichichiPoints: pichichiPts,
            updatedAt: new Date(),
          })
          .where(eq(seasonSpecialPredictions.id, sp.id));
      }

      specialPointsByUser.set(sp.userId, champPts + pichichiPts);
    }

    // 3. Rebuild leaderboard snapshots & badges idempotently
    await tx
      .delete(leaderboardSnapshots)
      .where(eq(leaderboardSnapshots.seasonId, seasonId));
    await tx.delete(userBadges).where(eq(userBadges.seasonId, seasonId));

    const allUsers = await tx
      .select({ id: users.id, username: users.username })
      .from(users);

    const finishedMdNumbers = sortedMatchdays
      .filter((md) => {
        const mdMatches = allMatches.filter((m) => m.matchdayId === md.id);
        return mdMatches.some((m) => m.status === "FINISHED");
      })
      .map((md) => md.number);

    let snapshotsWritten = 0;
    let badgesAwarded = 0;
    const latestFinishedMd =
      finishedMdNumbers.length > 0
        ? finishedMdNumbers[finishedMdNumbers.length - 1]
        : null;

    // Cumulative trackers per user
    const cumulative = new Map<
      string,
      {
        totalPoints: number;
        exactHits: number;
        diffHits: number;
        resultHits: number;
        totalGoalError: number;
        currentStreak: number;
        maxStreak: number;
      }
    >();

    for (const u of allUsers) {
      cumulative.set(u.id, {
        totalPoints: 0,
        exactHits: 0,
        diffHits: 0,
        resultHits: 0,
        totalGoalError: 0,
        currentStreak: 0,
        maxStreak: 0,
      });
    }

    for (const mdNumber of finishedMdNumbers) {
      const mdPreds = scoredPreds
        .filter((p) => mdById.get(p.matchdayId)?.number === mdNumber && p.outcomeCategory !== "PENDING")
        .sort((a, b) => a.matchKickoffMs - b.matchKickoffMs);

      const mdStatsByUser = new Map<
        string,
        {
          mdPoints: number;
          mdExact: number;
          hitFeaturedExact: boolean;
          hitWildcardExact: boolean;
        }
      >();

      for (const p of mdPreds) {
        const cum = cumulative.get(p.userId);
        if (!cum) continue;

        let mdStat = mdStatsByUser.get(p.userId);
        if (!mdStat) {
          mdStat = {
            mdPoints: 0,
            mdExact: 0,
            hitFeaturedExact: false,
            hitWildcardExact: false,
          };
          mdStatsByUser.set(p.userId, mdStat);
        }

        cum.totalPoints += p.pointsAwarded;
        mdStat.mdPoints += p.pointsAwarded;
        cum.totalGoalError += p.goalError ?? 0;

        if (p.outcomeCategory === "EXACT") {
          cum.exactHits += 1;
          mdStat.mdExact += 1;
          cum.currentStreak += 1;
          if (p.isFeatured) mdStat.hitFeaturedExact = true;
          if (p.isWildcard) mdStat.hitWildcardExact = true;
        } else if (p.outcomeCategory === "GOAL_DIFF") {
          cum.diffHits += 1;
          cum.currentStreak += 1;
        } else if (p.outcomeCategory === "RESULT") {
          cum.resultHits += 1;
          cum.currentStreak += 1;
        } else {
          cum.currentStreak = 0;
        }

        if (cum.currentStreak > cum.maxStreak) {
          cum.maxStreak = cum.currentStreak;
        }
      }

      const candidates: RankingCandidate[] = allUsers.map((u) => {
        const cum = cumulative.get(u.id)!;
        const mdStat = mdStatsByUser.get(u.id);
        const bonusSpecials =
          mdNumber === latestFinishedMd ? (specialPointsByUser.get(u.id) ?? 0) : 0;
        return {
          userId: u.id,
          username: u.username,
          totalPoints: cum.totalPoints + bonusSpecials,
          matchdayPoints: mdStat?.mdPoints ?? 0,
          exactHits: cum.exactHits,
          diffHits: cum.diffHits,
          resultHits: cum.resultHits,
          totalGoalError: cum.totalGoalError,
        };
      });

      const ranked = rankLeaderboard(candidates);
      if (ranked.length > 0) {
        await tx.insert(leaderboardSnapshots).values(
          ranked.map((r) => ({
            seasonId,
            matchdayNumber: mdNumber,
            userId: r.userId,
            rankPosition: r.rankPosition,
            totalPoints: r.totalPoints,
            matchdayPoints: r.matchdayPoints,
            exactHits: r.exactHits,
            diffHits: r.diffHits,
            resultHits: r.resultHits,
            totalGoalError: r.totalGoalError,
          })),
        );
        snapshotsWritten += ranked.length;
      }

      const maxMdPoints = Math.max(0, ...candidates.map((c) => c.matchdayPoints));
      const mdBadges: Array<{
        seasonId: string;
        userId: string;
        badgeCode: string;
        matchdayNumber: number;
        metadata: Record<string, number | string | boolean>;
      }> = [];

      for (const u of allUsers) {
        const cum = cumulative.get(u.id)!;
        const mdStat = mdStatsByUser.get(u.id);
        if (!mdStat) continue;

        const awarded = evaluateBadgesForMatchday({
          matchdayNumber: mdNumber,
          userId: u.id,
          username: u.username,
          matchdayPoints: mdStat.mdPoints,
          matchdayExactHits: mdStat.mdExact,
          hitFeaturedExact: mdStat.hitFeaturedExact,
          hitWildcardExact: mdStat.hitWildcardExact,
          maxConsecutiveResultHits: cum.maxStreak,
          isMatchdayWinner: maxMdPoints > 0 && mdStat.mdPoints === maxMdPoints,
        });

        for (const b of awarded) {
          mdBadges.push({
            seasonId,
            userId: b.userId,
            badgeCode: b.badgeCode,
            matchdayNumber: b.matchdayNumber,
            metadata: b.metadata,
          });
        }
      }

      if (mdBadges.length > 0) {
        await tx.insert(userBadges).values(mdBadges).onConflictDoNothing();
        badgesAwarded += mdBadges.length;
      }
    }

    await tx.insert(auditLogs).values({
      actorUserId,
      action: "SEASON_RECALCULATED",
      entityType: "season",
      entityId: seasonId,
      afterState: { reason, updatedPredictions, snapshotsWritten, badgesAwarded },
    });

    return { updatedPredictions, snapshotsWritten, badgesAwarded };
  });
}
