import React from "react";
import { StandingsTable } from "@/components/standings/StandingsTable";
import { getActiveSeason, getSeasonTeamsAndStandings } from "@/services/data-service";

export const dynamic = "force-dynamic";

export default async function StandingsPage() {
  let standings: Awaited<ReturnType<typeof getSeasonTeamsAndStandings>>["standings"] = [];
  if (process.env.DATABASE_URL) {
    try {
      const season = await getActiveSeason();
      if (season) {
        const res = await getSeasonTeamsAndStandings(season.id);
        standings = res.standings;
      }
    } catch {
      standings = [];
    }
  }
  return <StandingsTable standings={standings} />;
}
