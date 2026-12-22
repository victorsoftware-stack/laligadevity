import { NextRequest, NextResponse } from "next/server";
import { getRequestUser } from "@/lib/auth/session";
import { getActiveSeason, getMatchdayViewData } from "@/services/data-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const season = await getActiveSeason();
  if (!season) {
    return NextResponse.json({ error: "No active season" }, { status: 404 });
  }

  const mdParam = request.nextUrl.searchParams.get("number");
  let mdNumber: number | null = null;
  if (mdParam !== null) {
    const parsed = Number(mdParam);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 38) {
      return NextResponse.json({ error: "Invalid matchday number" }, { status: 400 });
    }
    mdNumber = parsed;
  }

  const user = await getRequestUser(request);
  const data = await getMatchdayViewData(season.id, mdNumber, user?.id ?? null);
  return NextResponse.json(data);
}
