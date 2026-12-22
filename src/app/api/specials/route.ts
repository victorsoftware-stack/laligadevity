import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { seasonSpecialPredictions, teams } from "@/db/schema";
import { seasonSpecialSchema } from "@/domain/validation/schemas";
import { getRequestUser } from "@/lib/auth/session";
import { isSafeOrigin } from "@/lib/security/csrf";
import { getActiveSeason } from "@/services/data-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const season = await getActiveSeason();
  if (!season) {
    return NextResponse.json({ error: "No active season" }, { status: 404 });
  }
  const user = await getRequestUser(request);
  const db = getDb();
  const teamList = await db
    .select({ id: teams.id, name: teams.name, shortName: teams.shortName })
    .from(teams)
    .where(eq(teams.seasonId, season.id))
    .orderBy(asc(teams.name));

  let mySpecial = null;
  if (user) {
    const [row] = await db
      .select()
      .from(seasonSpecialPredictions)
      .where(
        and(
          eq(seasonSpecialPredictions.seasonId, season.id),
          eq(seasonSpecialPredictions.userId, user.id),
        ),
      )
      .limit(1);
    mySpecial = row ?? null;
  }

  return NextResponse.json({
    season: {
      id: season.id,
      name: season.name,
      specialLockAt: season.specialLockAt.toISOString(),
      isLocked: Date.now() >= season.specialLockAt.getTime(),
      officialChampionTeamId: season.officialChampionTeamId,
      officialPichichiName: season.officialPichichiName,
    },
    teams: teamList,
    mySpecial,
  });
}

export async function POST(request: NextRequest) {
  if (!isSafeOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = seasonSpecialSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const season = await getActiveSeason();
  if (!season || season.id !== parsed.data.seasonId) {
    return NextResponse.json({ error: "Season not found" }, { status: 404 });
  }

  if (Date.now() >= season.specialLockAt.getTime()) {
    return NextResponse.json(
      { error: "Season special predictions are locked" },
      { status: 409 },
    );
  }

  const db = getDb();
  const [saved] = await db
    .insert(seasonSpecialPredictions)
    .values({
      userId: user.id,
      seasonId: season.id,
      predictedChampionTeamId: parsed.data.predictedChampionTeamId ?? null,
      predictedPichichiName: parsed.data.predictedPichichiName ?? null,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [seasonSpecialPredictions.userId, seasonSpecialPredictions.seasonId],
      set: {
        predictedChampionTeamId: parsed.data.predictedChampionTeamId ?? null,
        predictedPichichiName: parsed.data.predictedPichichiName ?? null,
        updatedAt: new Date(),
      },
    })
    .returning();

  return NextResponse.json({ special: saved });
}
