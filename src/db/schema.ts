import { sql } from "drizzle-orm";
import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  timestamp,
  jsonb,
  primaryKey,
  uniqueIndex,
  index,
  check,
  pgEnum,
} from "drizzle-orm/pg-core";
import type { ScoringConfig } from "@/domain/scoring/engine";

export const userRoleEnum = pgEnum("user_role", ["ADMIN", "PLAYER"]);
export const localeEnum = pgEnum("app_locale", ["es", "en"]);
export const themeEnum = pgEnum("app_theme", ["light", "dark", "system"]);
export const matchdayStatusEnum = pgEnum("matchday_status", [
  "UPCOMING",
  "LIVE",
  "FINISHED",
]);
export const matchStatusEnum = pgEnum("match_status", [
  "SCHEDULED",
  "LIVE",
  "FINISHED",
  "POSTPONED",
  "CANCELLED",
]);
export const outcomeCategoryEnum = pgEnum("outcome_category", [
  "EXACT",
  "GOAL_DIFF",
  "RESULT",
  "MISS",
  "PENDING",
]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 160 }).notNull(),
    username: varchar("username", { length: 32 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    role: userRoleEnum("role").notNull().default("PLAYER"),
    locale: localeEnum("locale").notNull().default("es"),
    theme: themeEnum("theme").notNull().default("system"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("users_email_unique").on(t.email),
    uniqueIndex("users_username_unique").on(t.username),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 128 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipHash: varchar("ip_hash", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("sessions_token_hash_unique").on(t.tokenHash),
    index("sessions_user_expires_idx").on(t.userId, t.expiresAt),
  ],
);

export const seasons = pgTable(
  "seasons",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 40 }).notNull(),
    slug: varchar("slug", { length: 40 }).notNull(),
    isActive: boolean("is_active").notNull().default(false),
    specialLockAt: timestamp("special_lock_at", { withTimezone: true }).notNull(),
    officialChampionTeamId: uuid("official_champion_team_id"),
    officialPichichiName: varchar("official_pichichi_name", { length: 80 }),
    scoringConfig: jsonb("scoring_config").$type<ScoringConfig>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("seasons_slug_unique").on(t.slug),
    index("seasons_active_idx").on(t.isActive),
  ],
);

export const teams = pgTable(
  "teams",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 80 }).notNull(),
    shortName: varchar("short_name", { length: 5 }).notNull(),
    slug: varchar("slug", { length: 60 }).notNull(),
    crestSvgKey: varchar("crest_svg_key", { length: 40 }).notNull(),
    primaryColor: varchar("primary_color", { length: 16 }).notNull(),
    secondaryColor: varchar("secondary_color", { length: 16 }).notNull(),
  },
  (t) => [
    uniqueIndex("teams_season_slug_unique").on(t.seasonId, t.slug),
    index("teams_season_idx").on(t.seasonId),
  ],
);

export const matchdays = pgTable(
  "matchdays",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    name: varchar("name", { length: 60 }).notNull(),
    status: matchdayStatusEnum("status").notNull().default("UPCOMING"),
    startsAt: timestamp("starts_at", { withTimezone: true }),
    endsAt: timestamp("ends_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("matchdays_season_number_unique").on(t.seasonId, t.number),
    index("matchdays_season_status_idx").on(t.seasonId, t.status),
    check("matchdays_number_range", sql`${t.number} BETWEEN 1 AND 38`),
  ],
);

export const matches = pgTable(
  "matches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    matchdayId: uuid("matchday_id")
      .notNull()
      .references(() => matchdays.id, { onDelete: "cascade" }),
    homeTeamId: uuid("home_team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "restrict" }),
    awayTeamId: uuid("away_team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "restrict" }),
    kickoffAt: timestamp("kickoff_at", { withTimezone: true }).notNull(),
    status: matchStatusEnum("status").notNull().default("SCHEDULED"),
    homeScore: integer("home_score"),
    awayScore: integer("away_score"),
    isFeatured: boolean("is_featured").notNull().default(false),
    externalId: varchar("external_id", { length: 64 }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("matches_matchday_kickoff_idx").on(t.matchdayId, t.kickoffAt),
    index("matches_season_status_idx").on(t.seasonId, t.status),
    index("matches_kickoff_idx").on(t.kickoffAt),
    check("matches_distinct_teams", sql`${t.homeTeamId} <> ${t.awayTeamId}`),
    check(
      "matches_home_score_non_negative",
      sql`${t.homeScore} IS NULL OR (${t.homeScore} >= 0 AND ${t.homeScore} <= 20)`,
    ),
    check(
      "matches_away_score_non_negative",
      sql`${t.awayScore} IS NULL OR (${t.awayScore} >= 0 AND ${t.awayScore} <= 20)`,
    ),
  ],
);

export const predictions = pgTable(
  "predictions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    matchId: uuid("match_id")
      .notNull()
      .references(() => matches.id, { onDelete: "cascade" }),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    matchdayId: uuid("matchday_id")
      .notNull()
      .references(() => matchdays.id, { onDelete: "cascade" }),
    predictedHome: integer("predicted_home").notNull(),
    predictedAway: integer("predicted_away").notNull(),
    isWildcard: boolean("is_wildcard").notNull().default(false),
    pointsAwarded: integer("points_awarded").notNull().default(0),
    outcomeCategory: outcomeCategoryEnum("outcome_category").notNull().default("PENDING"),
    goalError: integer("goal_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("predictions_user_match_unique").on(t.userId, t.matchId),
    uniqueIndex("predictions_one_wildcard_per_matchday")
      .on(t.userId, t.matchdayId)
      .where(sql`${t.isWildcard} = true`),
    index("predictions_match_idx").on(t.matchId),
    index("predictions_user_matchday_idx").on(t.userId, t.matchdayId),
    index("predictions_season_user_idx").on(t.seasonId, t.userId),
    check("predictions_home_range", sql`${t.predictedHome} BETWEEN 0 AND 20`),
    check("predictions_away_range", sql`${t.predictedAway} BETWEEN 0 AND 20`),
  ],
);

export const seasonSpecialPredictions = pgTable(
  "season_special_predictions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    predictedChampionTeamId: uuid("predicted_champion_team_id").references(() => teams.id, {
      onDelete: "set null",
    }),
    predictedPichichiName: varchar("predicted_pichichi_name", { length: 80 }),
    championPoints: integer("champion_points").notNull().default(0),
    pichichiPoints: integer("pichichi_points").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("season_specials_user_season_unique").on(t.userId, t.seasonId)],
);

export const privateLeagues = pgTable(
  "private_leagues",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 60 }).notNull(),
    description: varchar("description", { length: 240 }).notNull().default(""),
    inviteCode: varchar("invite_code", { length: 20 }).notNull(),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("private_leagues_invite_code_unique").on(t.inviteCode),
    index("private_leagues_season_idx").on(t.seasonId),
  ],
);

export const privateLeagueMembers = pgTable(
  "private_league_members",
  {
    leagueId: uuid("league_id")
      .notNull()
      .references(() => privateLeagues.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.leagueId, t.userId] }),
    index("private_league_members_user_idx").on(t.userId),
  ],
);

export const leaderboardSnapshots = pgTable(
  "leaderboard_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    matchdayNumber: integer("matchday_number").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rankPosition: integer("rank_position").notNull(),
    totalPoints: integer("total_points").notNull().default(0),
    matchdayPoints: integer("matchday_points").notNull().default(0),
    exactHits: integer("exact_hits").notNull().default(0),
    diffHits: integer("diff_hits").notNull().default(0),
    resultHits: integer("result_hits").notNull().default(0),
    totalGoalError: integer("total_goal_error").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("leaderboard_snapshots_unique").on(
      t.seasonId,
      t.matchdayNumber,
      t.userId,
    ),
    index("leaderboard_snapshots_rank_idx").on(
      t.seasonId,
      t.matchdayNumber,
      t.rankPosition,
    ),
    index("leaderboard_snapshots_user_idx").on(t.seasonId, t.userId, t.matchdayNumber),
  ],
);

export const userBadges = pgTable(
  "user_badges",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    seasonId: uuid("season_id")
      .notNull()
      .references(() => seasons.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    badgeCode: varchar("badge_code", { length: 40 }).notNull(),
    matchdayNumber: integer("matchday_number").notNull(),
    metadata: jsonb("metadata").$type<Record<string, number | string | boolean>>().notNull().default({}),
    awardedAt: timestamp("awarded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("user_badges_unique").on(
      t.seasonId,
      t.userId,
      t.badgeCode,
      t.matchdayNumber,
    ),
    index("user_badges_user_idx").on(t.seasonId, t.userId),
  ],
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorUserId: uuid("actor_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: varchar("action", { length: 80 }).notNull(),
    entityType: varchar("entity_type", { length: 40 }).notNull(),
    entityId: varchar("entity_id", { length: 80 }).notNull(),
    beforeState: jsonb("before_state"),
    afterState: jsonb("after_state"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_logs_entity_idx").on(t.entityType, t.entityId, t.createdAt)],
);
