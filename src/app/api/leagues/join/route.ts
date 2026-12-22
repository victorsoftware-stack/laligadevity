import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { privateLeagueMembers, privateLeagues } from "@/db/schema";
import { joinLeagueSchema } from "@/domain/validation/schemas";
import { getRequestUser } from "@/lib/auth/session";
import { isSafeOrigin } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";

export async function POST(request: NextRequest) {
  if (!isSafeOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const rl = checkRateLimit(`league-join:${user.id}`, 15, 15 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many invite code attempts" }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = joinLeagueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid invite code format" }, { status: 400 });
  }

  const db = getDb();
  const [league] = await db
    .select()
    .from(privateLeagues)
    .where(eq(privateLeagues.inviteCode, parsed.data.inviteCode))
    .limit(1);

  if (!league) {
    return NextResponse.json({ error: "Invite code not found" }, { status: 404 });
  }

  await db
    .insert(privateLeagueMembers)
    .values({ leagueId: league.id, userId: user.id })
    .onConflictDoNothing();

  return NextResponse.json({ league });
}
