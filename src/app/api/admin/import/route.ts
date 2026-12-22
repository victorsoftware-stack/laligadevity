import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, matchdays, matches, teams } from "@/db/schema";
import { adminImportBatchSchema } from "@/domain/validation/schemas";
import { getRequestUser } from "@/lib/auth/session";
import { isSafeOrigin } from "@/lib/security/csrf";
import { recalculateSeason } from "@/services/scoring-service";

export async function POST(request: NextRequest) {
  if (!isSafeOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = adminImportBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const db = getDb();
  const teamList = await db
    .select()
    .from(teams)
    .where(eq(teams.seasonId, parsed.data.seasonId));
  const teamBySlug = new Map(teamList.map((t) => [t.slug, t.id]));

  const mdList = await db
    .select()
    .from(matchdays)
    .where(eq(matchdays.seasonId, parsed.data.seasonId));
  const mdByNumber = new Map(mdList.map((m) => [m.number, m.id]));

  let inserted = 0;
  for (const item of parsed.data.matches) {
    const homeTeamId = teamBySlug.get(item.homeSlug);
    const awayTeamId = teamBySlug.get(item.awaySlug);
    const matchdayId = mdByNumber.get(item.matchdayNumber);

    if (!homeTeamId || !awayTeamId || !matchdayId || homeTeamId === awayTeamId) {
      continue;
    }

    await db.insert(matches).values({
      seasonId: parsed.data.seasonId,
      matchdayId,
      homeTeamId,
      awayTeamId,
      kickoffAt: new Date(item.kickoffAt),
      status: item.status,
      homeScore: item.homeScore ?? null,
      awayScore: item.awayScore ?? null,
      isFeatured: item.isFeatured,
    });
    inserted += 1;
  }

  await db.insert(auditLogs).values({
    actorUserId: user.id,
    action: "MATCHES_IMPORTED",
    entityType: "season",
    entityId: parsed.data.seasonId,
    afterState: { requested: parsed.data.matches.length, inserted },
  });

  const recalc = await recalculateSeason(
    parsed.data.seasonId,
    user.id,
    "batch_import",
  );

  return NextResponse.json({ inserted, recalculation: recalc });
}
