import { NextResponse } from "next/server";
import { getActiveSeason, getSeasonTeamsAndStandings } from "@/services/data-service";

export const dynamic = "force-dynamic";

export async function GET() {
  const season = await getActiveSeason();
  if (!season) {
    return NextResponse.json({ error: "No active season" }, { status: 404 });
  }
  const { standings } = await getSeasonTeamsAndStandings(season.id);
  return NextResponse.json({ season: { id: season.id, name: season.name }, standings });
}
