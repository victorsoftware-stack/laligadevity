import "dotenv/config";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";
import { neon } from "@neondatabase/serverless";

async function runMigrations() {
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }

  console.log("🚀 Applying Drizzle SQL migrations to Neon...");
  const client = neon(url);
  const db = drizzle(client);
  await migrate(db, { migrationsFolder: "./drizzle/migrations" });
  console.log("✅ Migrations applied successfully!");
}

runMigrations().catch((err) => {
  console.error("❌ Migration failed:", err);
  process.exitCode = 1;
});
