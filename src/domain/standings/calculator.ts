export type FormLetter = "W" | "D" | "L";

export interface TeamInfo {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  crestSvgKey: string;
  primaryColor: string;
  secondaryColor: string;
}

export interface FinishedMatchRecord {
  id: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  kickoffAt: Date;
}

export interface StandingRow {
  position: number;
  teamId: string;
  teamName: string;
  shortName: string;
  slug: string;
  crestSvgKey: string;
  primaryColor: string;
  secondaryColor: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: FormLetter[];
  homeGoalsForAvg: number;
  homeGoalsAgainstAvg: number;
  awayGoalsForAvg: number;
  awayGoalsAgainstAvg: number;
}

/**
 * Computes the official La Liga standings table strictly from finished matches,
 * including the last-5 form string (W/D/L) and home/away goal averages to help players predict.
 */
export function computeStandings(
  teams: TeamInfo[],
  finishedMatches: FinishedMatchRecord[],
): StandingRow[] {
  const map = new Map<
    string,
    {
      info: TeamInfo;
      played: number;
      won: number;
      drawn: number;
      lost: number;
      goalsFor: number;
      goalsAgainst: number;
      points: number;
      homePlayed: number;
      homeGf: number;
      homeGa: number;
      awayPlayed: number;
      awayGf: number;
      awayGa: number;
      results: Array<{ at: number; letter: FormLetter }>;
    }
  >();

  for (const t of teams) {
    map.set(t.id, {
      info: t,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
      homePlayed: 0,
      homeGf: 0,
      homeGa: 0,
      awayPlayed: 0,
      awayGf: 0,
      awayGa: 0,
      results: [],
    });
  }

  const ordered = [...finishedMatches].sort(
    (a, b) => a.kickoffAt.getTime() - b.kickoffAt.getTime(),
  );

  for (const m of ordered) {
    const home = map.get(m.homeTeamId);
    const away = map.get(m.awayTeamId);
    if (!home || !away) continue;

    const at = m.kickoffAt.getTime();
    home.played += 1;
    away.played += 1;
    home.homePlayed += 1;
    away.awayPlayed += 1;

    home.goalsFor += m.homeScore;
    home.goalsAgainst += m.awayScore;
    home.homeGf += m.homeScore;
    home.homeGa += m.awayScore;

    away.goalsFor += m.awayScore;
    away.goalsAgainst += m.homeScore;
    away.awayGf += m.awayScore;
    away.awayGa += m.homeScore;

    if (m.homeScore > m.awayScore) {
      home.won += 1;
      home.points += 3;
      away.lost += 1;
      home.results.push({ at, letter: "W" });
      away.results.push({ at, letter: "L" });
    } else if (m.homeScore < m.awayScore) {
      away.won += 1;
      away.points += 3;
      home.lost += 1;
      home.results.push({ at, letter: "L" });
      away.results.push({ at, letter: "W" });
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += 1;
      away.points += 1;
      home.results.push({ at, letter: "D" });
      away.results.push({ at, letter: "D" });
    }
  }

  const round2 = (val: number) => Math.round(val * 100) / 100;

  const rows: StandingRow[] = [...map.values()].map((s) => {
    const goalDiff = s.goalsFor - s.goalsAgainst;
    const last5 = s.results.slice(-5).map((r) => r.letter);
    return {
      position: 0,
      teamId: s.info.id,
      teamName: s.info.name,
      shortName: s.info.shortName,
      slug: s.info.slug,
      crestSvgKey: s.info.crestSvgKey,
      primaryColor: s.info.primaryColor,
      secondaryColor: s.info.secondaryColor,
      played: s.played,
      won: s.won,
      drawn: s.drawn,
      lost: s.lost,
      goalsFor: s.goalsFor,
      goalsAgainst: s.goalsAgainst,
      goalDiff,
      points: s.points,
      form: last5,
      homeGoalsForAvg: s.homePlayed > 0 ? round2(s.homeGf / s.homePlayed) : 0,
      homeGoalsAgainstAvg: s.homePlayed > 0 ? round2(s.homeGa / s.homePlayed) : 0,
      awayGoalsForAvg: s.awayPlayed > 0 ? round2(s.awayGf / s.awayPlayed) : 0,
      awayGoalsAgainstAvg: s.awayPlayed > 0 ? round2(s.awayGa / s.awayPlayed) : 0,
    };
  });

  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.teamName.localeCompare(b.teamName, "es");
  });

  return rows.map((row, i) => ({ ...row, position: i + 1 }));
}
