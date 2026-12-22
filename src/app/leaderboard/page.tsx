import React from "react";
import {
  LeaderboardView,
  type LeaderboardPayload,
} from "@/components/leaderboard/LeaderboardView";
import { getActiveSeason, getLeaderboardData } from "@/services/data-service";

export const dynamic = "force-dynamic";

export default async function LeaderboardPage() {
  let data: LeaderboardPayload = {
    latestMatchdayNumber: null,
    rows: [],
    evolution: [],
    players: [],
  };

  if (process.env.DATABASE_URL) {
    try {
      const season = await getActiveSeason();
      if (season) {
        data = await getLeaderboardData(season.id);
      }
    } catch {
      // Fallback empty view
    }
  }

  return <LeaderboardView data={data} />;
}
