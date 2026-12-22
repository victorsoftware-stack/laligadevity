import { NextRequest, NextResponse } from "next/server";
import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, matchdays, matches, teams, users } from "@/db/schema";
import { getRequestUser } from "@/lib/auth/session";
import { getActiveSeason } from "@/services/data-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  const season = await getActiveSeason();
  if (!season) {
    return NextResponse.json({ error: "No active season" }, { status: 404 });
  }

  const db = getDb();
  const teamList = await db
    .select()
    .from(teams)
    .where(eq(teams.seasonId, season.id))
    .orderBy(asc(teams.name));
  const teamById = new Map(teamList.map((t) => [t.id, t]));

  const mdList = await db
    .select()
    .from(matchdays)
    .where(eq(matchdays.seasonId, season.id))
    .orderBy(asc(matchdays.number));
  const mdById = new Map(mdList.map((m) => [m.id, m.number]));

  const matchList = await db
    .select()
    .from(matches)
    .where(eq(matches.seasonId, season.id))
    .orderBy(asc(matches.kickoffAt));

  const logs = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      afterState: auditLogs.afterState,
      createdAt: auditLogs.createdAt,
      actorUsername: users.username,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.actorUserId, users.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(30);

  return NextResponse.json({
    season: {
      id: season.id,
      name: season.name,
      officialChampionTeamId: season.officialChampionTeamId,
      officialPichichiName: season.officialPichichiName,
      specialLockAt: season.specialLockAt.toISOString(),
    },
    teams: teamList,
    matches: matchList.map((m) => ({
      id: m.id,
      matchdayNumber: mdById.get(m.matchdayId) ?? 0,
      homeTeam: teamById.get(m.homeTeamId)?.name ?? "Home",
      awayTeam: teamById.get(m.awayTeamId)?.name ?? "Away",
      kickoffAt: m.kickoffAt.toISOString(),
      status: m.status,
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      isFeatured: m.isFeatured,
    })),
    auditLogs: logs,
  });
}
