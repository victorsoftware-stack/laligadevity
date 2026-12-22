import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";

export const SESSION_COOKIE_NAME = "laligadevity_session";
const SESSION_TTL_DAYS = 14;

export interface AuthUser {
  id: string;
  email: string;
  username: string;
  role: "ADMIN" | "PLAYER";
  locale: "es" | "en";
  theme: "light" | "dark" | "system";
}

export function hashToken(rawToken: string): string {
  const secret = process.env.AUTH_SECRET ?? "dev-fallback-secret-change-in-production";
  return createHash("sha256").update(`${secret}:${rawToken}`).digest("hex");
}

export function hashIp(ip: string | null): string | null {
  if (!ip) return null;
  const secret = process.env.AUTH_SECRET ?? "dev-fallback-secret-change-in-production";
  return createHash("sha256").update(`${secret}:ip:${ip}`).digest("hex").slice(0, 32);
}

export async function createSession(
  userId: string,
  ip: string | null = null,
): Promise<{ token: string; expiresAt: Date }> {
  const rawToken = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  const db = getDb();
  await db.insert(sessions).values({
    userId,
    tokenHash,
    expiresAt,
    ipHash: hashIp(ip),
  });

  return { token: rawToken, expiresAt };
}

export async function deleteSessionByToken(rawToken: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  const db = getDb();
  await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
}

export async function getUserFromToken(rawToken: string | undefined): Promise<AuthUser | null> {
  if (!rawToken || rawToken.length < 16) return null;

  const tokenHash = hashToken(rawToken);
  const now = new Date();
  const db = getDb();

  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      username: users.username,
      role: users.role,
      locale: users.locale,
      theme: users.theme,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  return rows[0] ?? null;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return getUserFromToken(token);
}

export async function getRequestUser(request: NextRequest): Promise<AuthUser | null> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return getUserFromToken(token);
}

export function getSessionCookieOptions(expiresAt: Date) {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}
