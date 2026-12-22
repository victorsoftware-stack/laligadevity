import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { auditLogs, seasons } from "@/db/schema";
import { adminUpdateSpecialsSchema } from "@/domain/validation/schemas";
import { getRequestUser } from "@/lib/auth/session";
import { isSafeOrigin } from "@/lib/security/csrf";
import { recalculateSeason } from "@/services/scoring-service";

export async function PATCH(request: NextRequest) {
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

  const parsed = adminUpdateSpecialsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const db = getDb();
  const [before] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.id, parsed.data.seasonId))
    .limit(1);

  if (!before) {
    return NextResponse.json({ error: "Season not found" }, { status: 404 });
  }

  const [updated] = await db
    .update(seasons)
    .set({
      officialChampionTeamId:
        parsed.data.officialChampionTeamId !== undefined
          ? parsed.data.officialChampionTeamId
          : before.officialChampionTeamId,
      officialPichichiName:
        parsed.data.officialPichichiName !== undefined
          ? parsed.data.officialPichichiName
          : before.officialPichichiName,
      specialLockAt: parsed.data.specialLockAt
        ? new Date(parsed.data.specialLockAt)
        : before.specialLockAt,
    })
    .where(eq(seasons.id, before.id))
    .returning();

  await db.insert(auditLogs).values({
    actorUserId: user.id,
    action: "SEASON_SPECIALS_UPDATED",
    entityType: "season",
    entityId: before.id,
    beforeState: {
      officialChampionTeamId: before.officialChampionTeamId,
      officialPichichiName: before.officialPichichiName,
    },
    afterState: {
      officialChampionTeamId: updated!.officialChampionTeamId,
      officialPichichiName: updated!.officialPichichiName,
    },
  });

  const recalc = await recalculateSeason(before.id, user.id, "specials_updated");
  return NextResponse.json({ season: updated, recalculation: recalc });
}
