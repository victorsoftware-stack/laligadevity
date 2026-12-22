import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { getDb, getTxDb } from "@/db";
import { matches, predictions, seasons } from "@/db/schema";
import { DEFAULT_SCORING_CONFIG, isMatchLocked } from "@/domain/scoring/engine";
import { upsertPredictionSchema } from "@/domain/validation/schemas";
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

  const rl = checkRateLimit(`pred:${user.id}`, 60, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many prediction updates" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = upsertPredictionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid prediction values", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const { matchId, predictedHome, predictedAway, isWildcard } = parsed.data;
  const db = getDb();

  const [match] = await db
    .select()
    .from(matches)
    .where(eq(matches.id, matchId))
    .limit(1);

  if (!match) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }

  const [season] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.id, match.seasonId))
    .limit(1);

  const lockMinutes =
    season?.scoringConfig?.lockMinutesBeforeKickoff ??
    DEFAULT_SCORING_CONFIG.lockMinutesBeforeKickoff;

  // Strict server-side UTC deadline enforcement (anti-cheat)
  const nowUtc = new Date();
  if (isMatchLocked(match.kickoffAt, match.status, nowUtc, lockMinutes)) {
    return NextResponse.json(
      { error: "Prediction window is closed for this match" },
      { status: 409 },
    );
  }

  const txDb = getTxDb();
  const saved = await txDb.transaction(async (tx) => {
    // If enabling wildcard, safely clear any existing wildcard in this matchday
    // ONLY if that other match is still open!
    if (isWildcard) {
      const existingWildcards = await tx
        .select({
          id: predictions.id,
          matchId: predictions.matchId,
        })
        .from(predictions)
        .where(
          and(
            eq(predictions.userId, user.id),
            eq(predictions.matchdayId, match.matchdayId),
            eq(predictions.isWildcard, true),
          ),
        );

      for (const wc of existingWildcards) {
        if (wc.matchId === match.id) continue;
        const [wcMatch] = await tx
          .select()
          .from(matches)
          .where(eq(matches.id, wc.matchId))
          .limit(1);
        if (
          wcMatch &&
          isMatchLocked(wcMatch.kickoffAt, wcMatch.status, nowUtc, lockMinutes)
        ) {
          throw new Error("WILDCARD_LOCKED_ON_STARTED_MATCH");
        }
        await tx
          .update(predictions)
          .set({ isWildcard: false, updatedAt: nowUtc })
          .where(eq(predictions.id, wc.id));
      }
    }

    const [row] = await tx
      .insert(predictions)
      .values({
        userId: user.id,
        matchId: match.id,
        seasonId: match.seasonId,
        matchdayId: match.matchdayId,
        predictedHome,
        predictedAway,
        isWildcard,
        pointsAwarded: 0,
        outcomeCategory: "PENDING",
      })
      .onConflictDoUpdate({
        target: [predictions.userId, predictions.matchId],
        set: {
          predictedHome,
          predictedAway,
          isWildcard,
          updatedAt: nowUtc,
        },
      })
      .returning({
        id: predictions.id,
        matchId: predictions.matchId,
        predictedHome: predictions.predictedHome,
        predictedAway: predictions.predictedAway,
        isWildcard: predictions.isWildcard,
        updatedAt: predictions.updatedAt,
      });

    return row!;
  }).catch((err: unknown) => {
    if (err instanceof Error && err.message === "WILDCARD_LOCKED_ON_STARTED_MATCH") {
      return "WILDCARD_LOCKED" as const;
    }
    throw err;
  });

  if (saved === "WILDCARD_LOCKED") {
    return NextResponse.json(
      { error: "Your wildcard was already used on a locked match in this matchday" },
      { status: 409 },
    );
  }

  return NextResponse.json({ prediction: saved, serverNowUtc: nowUtc.toISOString() });
}
