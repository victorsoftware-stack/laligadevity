import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { neon } from "@neondatabase/serverless";
import { Pool } from "pg";
import * as schema from "./schema";

type PgDb = ReturnType<typeof drizzlePg<typeof schema>>;
export type AppDatabase = PgDb;

let cachedDb: AppDatabase | null = null;
let cachedPool: Pool | null = null;

function isNeonHttpUrl(url: string): boolean {
  return url.includes("neon.tech");
}

export function getDb(): AppDatabase {
  if (cachedDb) return cachedDb;

  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured");
  }

  if (isNeonHttpUrl(url) && !process.env.USE_PG_POOL) {
    const client = neon(url);
    cachedDb = drizzleNeon(client, { schema }) as unknown as AppDatabase;
  } else {
    cachedPool = new Pool({
      connectionString: url,
      max: 10,
      ssl: url.includes("sslmode=require")
        ? { rejectUnauthorized: false }
        : undefined,
    });
    cachedDb = drizzlePg(cachedPool, { schema });
  }

  return cachedDb;
}

/**
 * Returns a transactional PostgreSQL client (Pool-backed) for atomic recalculations.
 * Neon's pooled URL supports standard Postgres connections with TLS.
 */
export function getTxDb(): PgDb {
  const url = process.env.DATABASE_URL ?? process.env.DIRECT_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured");
  }
  if (!cachedPool) {
    cachedPool = new Pool({
      connectionString: url,
      max: 5,
      ssl: url.includes("sslmode=require")
        ? { rejectUnauthorized: false }
        : undefined,
    });
  }
  return drizzlePg(cachedPool, { schema });
}

export const db = new Proxy({} as AppDatabase, {
  get(_target, prop) {
    const instance = getDb() as unknown as Record<PropertyKey, unknown>;
    const value = instance[prop];
    return typeof value === "function" ? value.bind(instance) : value;
  },
});

export async function closeDbPool(): Promise<void> {
  if (cachedPool) {
    await cachedPool.end();
    cachedPool = null;
    cachedDb = null;
  }
}

export { schema };
