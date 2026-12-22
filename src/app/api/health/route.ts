import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const hasDbUrl = Boolean(process.env.DATABASE_URL);
  let dbStatus: "connected" | "unconfigured" | "error" = hasDbUrl ? "connected" : "unconfigured";

  if (hasDbUrl) {
    try {
      const db = getDb();
      await db.execute(sql`SELECT 1`);
      dbStatus = "connected";
    } catch {
      dbStatus = "error";
    }
  }

  return NextResponse.json(
    {
      status: dbStatus === "error" ? "degraded" : "ok",
      app: "Laligadevity",
      database: dbStatus,
      timestamp: new Date().toISOString(),
    },
    { status: dbStatus === "error" ? 503 : 200 },
  );
}
