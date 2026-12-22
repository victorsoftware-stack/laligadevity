import { z } from "zod";

export const goalSchema = z
  .number({ invalid_type_error: "Goals must be a number" })
  .int("Goals must be an integer")
  .min(0, "Goals cannot be negative")
  .max(20, "Goals cannot exceed 20");

export const registerSchema = z.object({
  email: z.string().trim().email("Invalid email").max(160).toLowerCase(),
  username: z
    .string()
    .trim()
    .min(3, "Username must be at least 3 characters")
    .max(28, "Username must be at most 28 characters")
    .regex(/^[a-zA-Z0-9_.-]+$/, "Username can only contain letters, numbers, _, . and -"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
  locale: z.enum(["es", "en"]).optional().default("es"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Invalid email").max(160).toLowerCase(),
  password: z.string().min(1, "Password is required").max(128),
});

export const upsertPredictionSchema = z.object({
  matchId: z.string().uuid("Invalid match ID"),
  predictedHome: goalSchema,
  predictedAway: goalSchema,
  isWildcard: z.boolean().optional().default(false),
});

export const seasonSpecialSchema = z.object({
  seasonId: z.string().uuid("Invalid season ID"),
  predictedChampionTeamId: z.string().uuid("Invalid team ID").nullable().optional(),
  predictedPichichiName: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[\p{L}\p{N}\s.'-]+$/u, "Invalid player name")
    .nullable()
    .optional(),
});

export const createLeagueSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, "League name must be at least 3 characters")
    .max(60, "League name must be at most 60 characters"),
  description: z.string().trim().max(240).optional().default(""),
});

export const joinLeagueSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(6, "Invalid invite code")
    .max(20, "Invalid invite code")
    .regex(/^[A-Z0-9-]+$/, "Invalid invite code format"),
});

export const adminUpdateMatchSchema = z.object({
  status: z.enum(["SCHEDULED", "LIVE", "FINISHED", "POSTPONED", "CANCELLED"]),
  homeScore: goalSchema.nullable().optional(),
  awayScore: goalSchema.nullable().optional(),
  kickoffAt: z.string().datetime({ offset: true }).optional(),
  isFeatured: z.boolean().optional(),
});

export const adminUpdateSpecialsSchema = z.object({
  seasonId: z.string().uuid(),
  officialChampionTeamId: z.string().uuid().nullable().optional(),
  officialPichichiName: z.string().trim().max(80).nullable().optional(),
  specialLockAt: z.string().datetime({ offset: true }).optional(),
});

export const adminImportMatchSchema = z.object({
  matchdayNumber: z.number().int().min(1).max(38),
  homeSlug: z.string().trim().min(2).max(60),
  awaySlug: z.string().trim().min(2).max(60),
  kickoffAt: z.string().datetime({ offset: true }),
  status: z
    .enum(["SCHEDULED", "LIVE", "FINISHED", "POSTPONED", "CANCELLED"])
    .optional()
    .default("SCHEDULED"),
  homeScore: goalSchema.nullable().optional(),
  awayScore: goalSchema.nullable().optional(),
  isFeatured: z.boolean().optional().default(false),
});

export const adminImportBatchSchema = z.object({
  seasonId: z.string().uuid(),
  matches: z.array(adminImportMatchSchema).min(1).max(400),
});

export const profilePreferencesSchema = z.object({
  locale: z.enum(["es", "en"]).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
});
