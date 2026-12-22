import React from "react";
import { PredictionsDashboard } from "@/components/predictions/PredictionsDashboard";
import { getCurrentUser } from "@/lib/auth/session";
import { getActiveSeason, getMatchdayViewData } from "@/services/data-service";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let data = null;
  if (process.env.DATABASE_URL) {
    try {
      const season = await getActiveSeason();
      const user = await getCurrentUser();
      if (season) {
        data = await getMatchdayViewData(season.id, null, user?.id ?? null);
      }
    } catch {
      data = null;
    }
  }
  return <PredictionsDashboard initialData={data} />;
}
