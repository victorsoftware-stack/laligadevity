import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { privateLeagueMembers } from "@/db/schema";
import { getRequestUser } from "@/lib/auth/session";
import { getActiveSeason, getLeaderboardData } from "@/services/data-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const season = await getActiveSeason();
  if (!season) {
    return NextResponse.json({ error: "No active season" }, { status: 404 });
  }

  const leagueId = request.nextUrl.searchParams.get("leagueId");
  let leagueUserIds: string[] | undefined;

  if (leagueId) {
    // Anti-IDOR: private league leaderboard strictly requires authenticated membership (or ADMIN)
    const user = await getRequestUser(request);
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    const db = getDb();
    if (user.role !== "ADMIN") {
      const [membership] = await db
        .select()
        .from(privateLeagueMembers)
        .where(
          and(
            eq(privateLeagueMembers.leagueId, leagueId),
            eq(privateLeagueMembers.userId, user.id),
          ),
        )
        .limit(1);
      if (!membership) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const members = await db
      .select({ userId: privateLeagueMembers.userId })
      .from(privateLeagueMembers)
      .where(eq(privateLeagueMembers.leagueId, leagueId));
    leagueUserIds = members.map((m) => m.userId);
  }

  const data = await getLeaderboardData(season.id, leagueUserIds);
  return NextResponse.json(data);
}
