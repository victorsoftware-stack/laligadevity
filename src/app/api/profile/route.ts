import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { profilePreferencesSchema } from "@/domain/validation/schemas";
import { getRequestUser } from "@/lib/auth/session";
import { isSafeOrigin } from "@/lib/security/csrf";

export async function PATCH(request: NextRequest) {
  if (!isSafeOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const user = await getRequestUser(request);
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = profilePreferencesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid preferences" }, { status: 400 });
  }

  const db = getDb();
  const [updated] = await db
    .update(users)
    .set({
      ...(parsed.data.locale ? { locale: parsed.data.locale } : {}),
      ...(parsed.data.theme ? { theme: parsed.data.theme } : {}),
    })
    .where(eq(users.id, user.id))
    .returning({
      id: users.id,
      email: users.email,
      username: users.username,
      role: users.role,
      locale: users.locale,
      theme: users.theme,
    });

  return NextResponse.json({ user: updated });
}
