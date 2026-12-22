import { NextRequest, NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { getDb, getTxDb } from "@/db";
import { privateLeagueMembers, privateLeagues } from "@/db/schema";
import { createLeagueSchema } from "@/domain/validation/schemas";
import { getRequestUser } from "@/lib/auth/session";
import { generateInviteCode, isSafeOrigin, sanitizePlainText } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getActiveSeason } from "@/services/data-service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const db = getDb();
  const myLeagues = await db
    .select({
      id: privateLeagues.id,
      name: privateLeagues.name,
      description: privateLeagues.description,
      inviteCode: privateLeagues.inviteCode,
      createdByUserId: privateLeagues.createdByUserId,
      createdAt: privateLeagues.createdAt,
      memberCount: sql<number>`(SELECT count(*)::int FROM private_league_members plm WHERE plm.league_id = ${privateLeagues.id})`,
    })
    .from(privateLeagueMembers)
    .innerJoin(privateLeagues, eq(privateLeagueMembers.leagueId, privateLeagues.id))
    .where(eq(privateLeagueMembers.userId, user.id));

  return NextResponse.json({ leagues: myLeagues });
}

export async function POST(request: NextRequest) {
  if (!isSafeOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const rl = checkRateLimit(`league-create:${user.id}`, 10, 60 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many leagues created" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createLeagueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const season = await getActiveSeason();
  if (!season) {
    return NextResponse.json({ error: "No active season" }, { status: 404 });
  }

  const cleanName = sanitizePlainText(parsed.data.name);
  const cleanDesc = sanitizePlainText(parsed.data.description);
  const inviteCode = generateInviteCode();

  const txDb = getTxDb();
  const created = await txDb.transaction(async (tx) => {
    const [league] = await tx
      .insert(privateLeagues)
      .values({
        seasonId: season.id,
        name: cleanName,
        description: cleanDesc,
        inviteCode,
        createdByUserId: user.id,
      })
      .returning();

    await tx.insert(privateLeagueMembers).values({
      leagueId: league!.id,
      userId: user.id,
    });

    return league!;
  });

  return NextResponse.json({ league: { ...created, memberCount: 1 } }, { status: 201 });
}
