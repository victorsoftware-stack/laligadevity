import { describe, expect, it } from "vitest";
import {
  createLeagueSchema,
  joinLeagueSchema,
  registerSchema,
  upsertPredictionSchema,
} from "@/domain/validation/schemas";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { generateInviteCode } from "@/lib/security/csrf";
import { checkRateLimit } from "@/lib/security/rate-limit";

describe("Security Controls (OWASP Top 10)", () => {
  it("rejects negative, decimal, or out-of-range goal values", () => {
    const validId = "550e8400-e29b-41d4-a716-446655440000";
    expect(
      upsertPredictionSchema.safeParse({ matchId: validId, predictedHome: -1, predictedAway: 0 })
        .success,
    ).toBe(false);
    expect(
      upsertPredictionSchema.safeParse({ matchId: validId, predictedHome: 1.5, predictedAway: 0 })
        .success,
    ).toBe(false);
    expect(
      upsertPredictionSchema.safeParse({ matchId: validId, predictedHome: 99, predictedAway: 0 })
        .success,
    ).toBe(false);
    expect(
      upsertPredictionSchema.safeParse({ matchId: validId, predictedHome: 2, predictedAway: 1 })
        .success,
    ).toBe(true);
  });

  it("rejects SQLi/XSS payloads in usernames and invite codes", () => {
    expect(
      registerSchema.safeParse({
        email: "attacker@example.com",
        username: "<script>alert(1)</script>",
        password: "StrongPassword123!",
      }).success,
    ).toBe(false);
    expect(
      joinLeagueSchema.safeParse({
        inviteCode: "' OR 1=1 --",
      }).success,
    ).toBe(false);
    expect(
      createLeagueSchema.safeParse({
        name: "Liga Segura",
        description: "Grupo de amigos",
      }).success,
    ).toBe(true);
  });

  it("hashes passwords with scrypt and unique random salt", async () => {
    const h1 = await hashPassword("Laligadevity!2026");
    const h2 = await hashPassword("Laligadevity!2026");
    expect(h1).not.toBe(h2);
    expect(h1.startsWith("scrypt:")).toBe(true);
    expect(await verifyPassword("Laligadevity!2026", h1)).toBe(true);
    expect(await verifyPassword("WrongPassword", h1)).toBe(false);
  });

  it("generates unique high-entropy invite codes", () => {
    const codes = new Set(Array.from({ length: 50 }, () => generateInviteCode()));
    expect(codes.size).toBe(50);
    for (const c of codes) {
      expect(c).toMatch(/^LD-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    }
  });

  it("enforces sliding-window rate limiting", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);
  });
});
