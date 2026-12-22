import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, matches } from "@/db/schema";
import { adminUpdateMatchSchema } from "@/domain/validation/schemas";
import { getRequestUser } from "@/lib/auth/session";
import { isSafeOrigin } from "@/lib/security/csrf";
import { recalculateSeason } from "@/services/scoring-service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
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

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid match ID" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = adminUpdateMatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const db = getDb();
  const [before] = await db
    .select()
    .from(matches)
    .where(eq(matches.id, id))
    .limit(1);

  if (!before) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }

  const data = parsed.data;
  if (
    data.status === "FINISHED" &&
    (data.homeScore === null ||
      data.homeScore === undefined ||
      data.awayScore === null ||
      data.awayScore === undefined)
  ) {
    return NextResponse.json(
      { error: "Finished matches require both homeScore and awayScore" },
      { status: 400 },
    );
  }

  const [updated] = await db
    .update(matches)
    .set({
      status: data.status,
      homeScore: data.status === "FINISHED" || data.status === "LIVE" ? data.homeScore ?? before.homeScore : data.homeScore ?? null,
      awayScore: data.status === "FINISHED" || data.status === "LIVE" ? data.awayScore ?? before.awayScore : data.awayScore ?? null,
      kickoffAt: data.kickoffAt ? new Date(data.kickoffAt) : before.kickoffAt,
      isFeatured: data.isFeatured !== undefined ? data.isFeatured : before.isFeatured,
      updatedAt: new Date(),
    })
    .where(eq(matches.id, id))
    .returning();

  await db.insert(auditLogs).values({
    actorUserId: user.id,
    action: "MATCH_UPDATED",
    entityType: "match",
    entityId: id,
    beforeState: {
      status: before.status,
      homeScore: before.homeScore,
      awayScore: before.awayScore,
      kickoffAt: before.kickoffAt.toISOString(),
      isFeatured: before.isFeatured,
    },
    afterState: {
      status: updated!.status,
      homeScore: updated!.homeScore,
      awayScore: updated!.awayScore,
      kickoffAt: updated!.kickoffAt.toISOString(),
      isFeatured: updated!.isFeatured,
    },
  });

  // Trigger atomic idempotent recalculation immediately
  const recalc = await recalculateSeason(before.seasonId, user.id, `match_updated:${id}`);

  return NextResponse.json({ match: updated, recalculation: recalc });
}
