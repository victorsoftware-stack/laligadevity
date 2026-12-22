import { NextRequest, NextResponse } from "next/server";
import { eq, or } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { registerSchema } from "@/domain/validation/schemas";
import { hashPassword } from "@/lib/auth/password";
import { createSession, getSessionCookieOptions } from "@/lib/auth/session";
import { isSafeOrigin } from "@/lib/security/csrf";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(request: NextRequest) {
  if (!isSafeOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const ip = getClientIp(request.headers);
  const rl = checkRateLimit(`register:${ip}`, 10, 60 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts" },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const { email, username, password, locale } = parsed.data;
  const db = getDb();

  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(or(eq(users.email, email), eq(users.username, username)))
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json(
      { error: "Email or username is already registered" },
      { status: 409 },
    );
  }

  const passwordHash = await hashPassword(password);
  const [created] = await db
    .insert(users)
    .values({
      email,
      username,
      passwordHash,
      role: "PLAYER", // Always PLAYER on public signup (least privilege)
      locale,
      theme: "system",
    })
    .returning({
      id: users.id,
      email: users.email,
      username: users.username,
      role: users.role,
      locale: users.locale,
      theme: users.theme,
    });

  const { token, expiresAt } = await createSession(created!.id, ip);
  const response = NextResponse.json({ user: created }, { status: 201 });
  response.cookies.set(getSessionCookieOptions(expiresAt).name, token, getSessionCookieOptions(expiresAt));
  return response;
}
