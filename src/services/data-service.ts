import { asc, desc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import {
  leaderboardSnapshots,
  matchdays,
  matches,
  predictions,
  seasons,
  teams,
  userBadges,
  users,
} from "@/db/schema";
import { computeConsensus } from "@/domain/consensus/aggregate";
import {
  arePredictionsPublic,
  DEFAULT_SCORING_CONFIG,
  isMatchLocked,
} from "@/domain/scoring/engine";
import { computeStandings, type StandingRow } from "@/domain/standings/calculator";

export async function getActiveSeason() {
  const db = getDb();
  const [season] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.isActive, true))
    .limit(1);
  return season ?? null;
}

export async function getSeasonTeamsAndStandings(seasonId: string): Promise<{
  teamList: Array<typeof teams.$inferSelect>;
  standings: StandingRow[];
  standingsByTeamId: Map<string, StandingRow>;
}> {
  const db = getDb();
  const teamList = await db
    .select()
    .from(teams)
    .where(eq(teams.seasonId, seasonId))
    .orderBy(asc(teams.name));

  const finishedMatches = await db
    .select({
      id: matches.id,
      homeTeamId: matches.homeTeamId,
      awayTeamId: matches.awayTeamId,
      homeScore: matches.homeScore,
      awayScore: matches.awayScore,
      kickoffAt: matches.kickoffAt,
      status: matches.status,
    })
    .from(matches)
    .where(eq(matches.seasonId, seasonId));

  const validFinished = finishedMatches
    .filter(
      (m): m is typeof m & { homeScore: number; awayScore: number } =>
        m.status === "FINISHED" && m.homeScore !== null && m.awayScore !== null,
    )
    .map((m) => ({
      id: m.id,
      homeTeamId: m.homeTeamId,
      awayTeamId: m.awayTeamId,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      kickoffAt: m.kickoffAt,
    }));

  const standings = computeStandings(
    teamList.map((t) => ({
      id: t.id,
      name: t.name,
      shortName: t.shortName,
      slug: t.slug,
      crestSvgKey: t.crestSvgKey,
      primaryColor: t.primaryColor,
      secondaryColor: t.secondaryColor,
    })),
    validFinished,
  );

  return {
    teamList,
    standings,
    standingsByTeamId: new Map(standings.map((s) => [s.teamId, s])),
  };
}

export async function getMatchdayViewData(
  seasonId: string,
  matchdayNumber: number | null,
  viewerUserId: string | null,
) {
  const db = getDb();
  const [season] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.id, seasonId))
    .limit(1);
  if (!season) return null;

  const config = season.scoringConfig ?? DEFAULT_SCORING_CONFIG;
  const nowUtc = new Date();

  const allMatchdays = await db
    .select()
    .from(matchdays)
    .where(eq(matchdays.seasonId, seasonId))
    .orderBy(asc(matchdays.number));

  const activeMds = allMatchdays.filter((md) => md.number <= 5 || md.status !== "UPCOMING");
  let selectedMd = matchdayNumber
    ? allMatchdays.find((m) => m.number === matchdayNumber)
    : allMatchdays.find((m) => m.status === "LIVE") ??
      allMatchdays.find((m) => m.status === "UPCOMING" && m.number >= 4) ??
      allMatchdays[0];

  if (!selectedMd) {
    selectedMd = allMatchdays[0];
  }
  if (!selectedMd) return null;

  const { standingsByTeamId, teamList } = await getSeasonTeamsAndStandings(seasonId);
  const teamById = new Map(teamList.map((t) => [t.id, t]));

  const mdMatches = await db
    .select()
    .from(matches)
    .where(eq(matches.matchdayId, selectedMd.id))
    .orderBy(asc(matches.kickoffAt));

  const matchIds = mdMatches.map((m) => m.id);
  const mdPredictions =
    matchIds.length > 0
      ? await db
          .select({
            matchId: predictions.matchId,
            userId: predictions.userId,
            predictedHome: predictions.predictedHome,
            predictedAway: predictions.predictedAway,
            isWildcard: predictions.isWildcard,
            pointsAwarded: predictions.pointsAwarded,
            outcomeCategory: predictions.outcomeCategory,
            username: users.username,
          })
          .from(predictions)
          .innerJoin(users, eq(predictions.userId, users.id))
          .where(inArray(predictions.matchId, matchIds))
      : [];

  let pendingNext24hCount = 0;
  let summaryPoints = 0;
  let summaryExact = 0;
  let summaryHits = 0;

  const enrichedMatches = mdMatches.map((m) => {
    const picksForMatch = mdPredictions.filter((p) => p.matchId === m.id);
    const consensus = computeConsensus(
      picksForMatch.map((p) => ({
        predictedHome: p.predictedHome,
        predictedAway: p.predictedAway,
      })),
    );
    const locked = isMatchLocked(
      m.kickoffAt,
      m.status,
      nowUtc,
      config.lockMinutesBeforeKickoff,
    );
    const publicPicksAllowed = arePredictionsPublic(m.kickoffAt, m.status, nowUtc);
    const myPick = viewerUserId
      ? picksForMatch.find((p) => p.userId === viewerUserId) ?? null
      : null;

    if (
      !locked &&
      !myPick &&
      m.kickoffAt.getTime() - nowUtc.getTime() <= 24 * 60 * 60 * 1000 &&
      m.kickoffAt.getTime() > nowUtc.getTime()
    ) {
      pendingNext24hCount += 1;
    }

    if (myPick && m.status === "FINISHED") {
      summaryPoints += myPick.pointsAwarded;
      if (myPick.outcomeCategory === "EXACT") {
        summaryExact += 1;
        summaryHits += 1;
      } else if (
        myPick.outcomeCategory === "GOAL_DIFF" ||
        myPick.outcomeCategory === "RESULT"
      ) {
        summaryHits += 1;
      }
    }

    const homeTeam = teamById.get(m.homeTeamId);
    const awayTeam = teamById.get(m.awayTeamId);
    const homeStanding = standingsByTeamId.get(m.homeTeamId) ?? null;
    const awayStanding = standingsByTeamId.get(m.awayTeamId) ?? null;

    return {
      id: m.id,
      kickoffAt: m.kickoffAt.toISOString(),
      status: m.status,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      isFeatured: m.isFeatured,
      locked,
      publicPicksAllowed,
      homeTeam: homeTeam
        ? {
            id: homeTeam.id,
            name: homeTeam.name,
            shortName: homeTeam.shortName,
            slug: homeTeam.slug,
            primaryColor: homeTeam.primaryColor,
            secondaryColor: homeTeam.secondaryColor,
          }
        : null,
      awayTeam: awayTeam
        ? {
            id: awayTeam.id,
            name: awayTeam.name,
            shortName: awayTeam.shortName,
            slug: awayTeam.slug,
            primaryColor: awayTeam.primaryColor,
            secondaryColor: awayTeam.secondaryColor,
          }
        : null,
      homeContext: homeStanding
        ? {
            position: homeStanding.position,
            points: homeStanding.points,
            form: homeStanding.form,
            goalsForAvg: homeStanding.homeGoalsForAvg,
            goalsAgainstAvg: homeStanding.homeGoalsAgainstAvg,
          }
        : null,
      awayContext: awayStanding
        ? {
            position: awayStanding.position,
            points: awayStanding.points,
            form: awayStanding.form,
            goalsForAvg: awayStanding.awayGoalsForAvg,
            goalsAgainstAvg: awayStanding.awayGoalsAgainstAvg,
          }
        : null,
      consensus,
      myPrediction: myPick
        ? {
            predictedHome: myPick.predictedHome,
            predictedAway: myPick.predictedAway,
            isWildcard: myPick.isWildcard,
            pointsAwarded: myPick.pointsAwarded,
            outcomeCategory: myPick.outcomeCategory,
          }
        : null,
      // Strict Anti-Copy Privacy: NEVER return other users' picks before kickoff
      communityPicks: publicPicksAllowed
        ? picksForMatch.map((p) => ({
            username: p.username,
            predictedHome: p.predictedHome,
            predictedAway: p.predictedAway,
            isWildcard: p.isWildcard,
            pointsAwarded: p.pointsAwarded,
            outcomeCategory: p.outcomeCategory,
          }))
        : [],
    };
  });

  return {
    season: {
      id: season.id,
      name: season.name,
      scoringConfig: config,
    },
    serverNowUtc: nowUtc.toISOString(),
    matchdays: (activeMds.length > 0 ? activeMds : allMatchdays).map((m) => ({
      number: m.number,
      name: m.name,
      status: m.status,
    })),
    allMatchdaysCount: allMatchdays.length,
    selectedMatchday: {
      id: selectedMd.id,
      number: selectedMd.number,
      name: selectedMd.name,
      status: selectedMd.status,
    },
    pendingNext24hCount,
    summary: {
      points: summaryPoints,
      exact: summaryExact,
      hits: summaryHits,
      isFinished: selectedMd.status === "FINISHED",
    },
    matches: enrichedMatches,
  };
}

export async function getLeaderboardData(seasonId: string, leagueUserIds?: string[]) {
  const db = getDb();
  const snapshots = await db
    .select({
      matchdayNumber: leaderboardSnapshots.matchdayNumber,
      userId: leaderboardSnapshots.userId,
      username: users.username,
      rankPosition: leaderboardSnapshots.rankPosition,
      totalPoints: leaderboardSnapshots.totalPoints,
      matchdayPoints: leaderboardSnapshots.matchdayPoints,
      exactHits: leaderboardSnapshots.exactHits,
      diffHits: leaderboardSnapshots.diffHits,
      resultHits: leaderboardSnapshots.resultHits,
      totalGoalError: leaderboardSnapshots.totalGoalError,
    })
    .from(leaderboardSnapshots)
    .innerJoin(users, eq(leaderboardSnapshots.userId, users.id))
    .where(eq(leaderboardSnapshots.seasonId, seasonId))
    .orderBy(asc(leaderboardSnapshots.matchdayNumber), asc(leaderboardSnapshots.rankPosition));

  const filtered = leagueUserIds
    ? snapshots.filter((s) => leagueUserIds.includes(s.userId))
    : snapshots;

  const mdNumbers = [...new Set(filtered.map((s) => s.matchdayNumber))].sort((a, b) => a - b);
  const latestMd = mdNumbers.length > 0 ? (mdNumbers[mdNumbers.length - 1] ?? null) : null;

  const latestRows = latestMd
    ? filtered.filter((s) => s.matchdayNumber === latestMd)
    : [];

  const allBadges = await db
    .select({
      userId: userBadges.userId,
      badgeCode: userBadges.badgeCode,
      matchdayNumber: userBadges.matchdayNumber,
    })
    .from(userBadges)
    .where(eq(userBadges.seasonId, seasonId))
    .orderBy(desc(userBadges.matchdayNumber));

  const badgesByUser = new Map<string, string[]>();
  for (const b of allBadges) {
    const list = badgesByUser.get(b.userId) ?? [];
    if (!list.includes(b.badgeCode)) {
      list.push(b.badgeCode);
    }
    badgesByUser.set(b.userId, list);
  }

  return {
    latestMatchdayNumber: latestMd,
    matchdayNumbers: mdNumbers,
    rows: latestRows.map((r, idx) => ({
      ...r,
      rankPosition: leagueUserIds ? idx + 1 : r.rankPosition,
      badges: badgesByUser.get(r.userId) ?? [],
    })),
    evolution: mdNumbers.map((md) => {
      const point: Record<string, string | number> = { matchday: `J${md}` };
      for (const s of filtered) {
        if (s.matchdayNumber === md) {
          point[s.username] = s.rankPosition;
        }
      }
      return point;
    }),
    players: [...new Set(latestRows.map((r) => r.username))],
  };
}
