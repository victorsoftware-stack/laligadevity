import { describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { closeDbPool, getDb } from "@/db";

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("PostgreSQL Integration", () => {
  it("connects to PostgreSQL and executes parameterized query", async () => {
    const db = getDb();
    const res = await db.execute(sql`SELECT 1 AS ok`);
    expect(res).toBeDefined();
    await closeDbPool();
  });
});
