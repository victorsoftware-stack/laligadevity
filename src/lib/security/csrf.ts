import { randomBytes } from "crypto";
import { NextRequest } from "next/server";

const INVITE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * Generates a high-entropy, human-readable invite code (e.g. LIGA-A7K9-M3Q2).
 */
export function generateInviteCode(): string {
  const bytes = randomBytes(8);
  let part = "";
  for (let i = 0; i < 8; i++) {
    const idx = (bytes[i] ?? 0) % INVITE_ALPHABET.length;
    part += INVITE_ALPHABET[idx];
  }
  return `LD-${part.slice(0, 4)}-${part.slice(4, 8)}`;
}

/**
 * Validates Origin/Host consistency for state-changing requests (CSRF defense-in-depth
 * alongside SameSite=Lax cookies).
 */
export function isSafeOrigin(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") {
    return true;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    // Allow non-browser API clients (e.g., integration tests) that don't send Origin
    return true;
  }

  try {
    const originUrl = new URL(origin);
    const host = request.headers.get("host");
    if (host && originUrl.host === host) {
      return true;
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (appUrl && new URL(appUrl).host === originUrl.host) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Sanitizes text for CSV export / strips control chars from user display strings.
 */
export function sanitizePlainText(value: string): string {
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim();
}
