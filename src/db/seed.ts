import "dotenv/config";
import { eq } from "drizzle-orm";
import { closeDbPool, getDb } from "./index";
import {
  matchdays,
  matches,
  predictions,
  privateLeagueMembers,
  privateLeagues,
  seasons,
  teams,
  users,
} from "./schema";
import { DEFAULT_SCORING_CONFIG } from "@/domain/scoring/engine";
import { hashPassword } from "@/lib/auth/password";
import { recalculateSeason } from "@/services/scoring-service";

const LA_LIGA_TEAMS = [
  { name: "Real Madrid", shortName: "RMA", slug: "real-madrid", primaryColor: "#1E293B", secondaryColor: "#F59E0B" },
  { name: "FC Barcelona", shortName: "FCB", slug: "fc-barcelona", primaryColor: "#1D4ED8", secondaryColor: "#DC2626" },
  { name: "Atlético de Madrid", shortName: "ATM", slug: "atletico-madrid", primaryColor: "#DC2626", secondaryColor: "#FFFFFF" },
  { name: "Athletic Club", shortName: "ATH", slug: "athletic-club", primaryColor: "#B91C1C", secondaryColor: "#111827" },
  { name: "Real Sociedad", shortName: "RSO", slug: "real-sociedad", primaryColor: "#0284C7", secondaryColor: "#FFFFFF" },
  { name: "Villarreal CF", shortName: "VIL", slug: "villarreal", primaryColor: "#EAB308", secondaryColor: "#1E3A8A" },
  { name: "Real Betis", shortName: "BET", slug: "real-betis", primaryColor: "#059669", secondaryColor: "#FFFFFF" },
  { name: "Sevilla FC", shortName: "SEV", slug: "sevilla", primaryColor: "#DC2626", secondaryColor: "#F8FAFC" },
  { name: "Girona FC", shortName: "GIR", slug: "girona", primaryColor: "#E11D48", secondaryColor: "#FFFFFF" },
  { name: "Valencia CF", shortName: "VAL", slug: "valencia", primaryColor: "#F97316", secondaryColor: "#111827" },
  { name: "CA Osasuna", shortName: "OSA", slug: "osasuna", primaryColor: "#991B1B", secondaryColor: "#1E3A8A" },
  { name: "RC Celta", shortName: "CEL", slug: "celta", primaryColor: "#38BDF8", secondaryColor: "#FFFFFF" },
  { name: "RCD Mallorca", shortName: "MLL", slug: "mallorca", primaryColor: "#DC2626", secondaryColor: "#0F172A" },
  { name: "Rayo Vallecano", shortName: "RAY", slug: "rayo-vallecano", primaryColor: "#EF4444", secondaryColor: "#FFFFFF" },
  { name: "Getafe CF", shortName: "GET", slug: "getafe", primaryColor: "#1D4ED8", secondaryColor: "#93C5FD" },
  { name: "Deportivo Alavés", shortName: "ALA", slug: "alaves", primaryColor: "#2563EB", secondaryColor: "#FFFFFF" },
  { name: "UD Las Palmas", shortName: "LPA", slug: "las-palmas", primaryColor: "#FACC15", secondaryColor: "#1D4ED8" },
  { name: "RCD Espanyol", shortName: "ESP", slug: "espanyol", primaryColor: "#0284C7", secondaryColor: "#E0F2FE" },
  { name: "CD Leganés", shortName: "LEG", slug: "leganes", primaryColor: "#1D4ED8", secondaryColor: "#FFFFFF" },
  { name: "Real Valladolid", shortName: "VLL", slug: "real-valladolid", primaryColor: "#7C3AED", secondaryColor: "#FFFFFF" },
];

async function seed() {
  const db = getDb();

  console.log("🌱 Seeding Laligadevity database...");

  // 1. Season 2026/27
  let [season] = await db
    .select()
    .from(seasons)
    .where(eq(seasons.slug, "laliga-2026-27"))
    .limit(1);

  if (!season) {
    const [created] = await db
      .insert(seasons)
      .values({
        name: "La Liga 2026/27",
        slug: "laliga-2026-27",
        isActive: true,
        specialLockAt: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
        scoringConfig: DEFAULT_SCORING_CONFIG,
      })
      .returning();
    season = created!;
  }

  // 2. Teams (20 La Liga clubs)
  const existingTeams = await db
    .select()
    .from(teams)
    .where(eq(teams.seasonId, season.id));

  const teamBySlug = new Map(existingTeams.map((t) => [t.slug, t]));

  for (const t of LA_LIGA_TEAMS) {
    if (!teamBySlug.has(t.slug)) {
      const [inserted] = await db
        .insert(teams)
        .values({
          seasonId: season.id,
          name: t.name,
          shortName: t.shortName,
          slug: t.slug,
          crestSvgKey: t.shortName.toLowerCase(),
          primaryColor: t.primaryColor,
          secondaryColor: t.secondaryColor,
        })
        .returning();
      teamBySlug.set(t.slug, inserted!);
    }
  }

  // 3. Matchdays 1..38
  const existingMds = await db
    .select()
    .from(matchdays)
    .where(eq(matchdays.seasonId, season.id));
  const mdByNumber = new Map(existingMds.map((m) => [m.number, m]));

  for (let num = 1; num <= 38; num++) {
    if (!mdByNumber.has(num)) {
      const [inserted] = await db
        .insert(matchdays)
        .values({
          seasonId: season.id,
          number: num,
          name: `Jornada ${num}`,
          status: num <= 3 ? "FINISHED" : num === 4 ? "UPCOMING" : "UPCOMING",
        })
        .returning();
      mdByNumber.set(num, inserted!);
    }
  }

  // 4. Users (Single ADMIN + 4 demo players)
  const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@laligadevity.com";
  const adminUsername = process.env.SEED_ADMIN_USERNAME ?? "admin";
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? "Laligadevity!2026";

  const ensureUser = async (
    email: string,
    username: string,
    password: string,
    role: "ADMIN" | "PLAYER",
  ) => {
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing) return existing;
    const passwordHash = await hashPassword(password);
    const [created] = await db
      .insert(users)
      .values({ email, username, passwordHash, role, locale: "es", theme: "system" })
      .returning();
    return created!;
  };

  const adminUser = await ensureUser(adminEmail, adminUsername, adminPassword, "ADMIN");
  const player1 = await ensureUser("carlos@laligadevity.com", "carlos_10", "DemoUser!2026", "PLAYER");
  const player2 = await ensureUser("laura@laligadevity.com", "laura_fc", "DemoUser!2026", "PLAYER");
  const player3 = await ensureUser("diego@laligadevity.com", "diego_gol", "DemoUser!2026", "PLAYER");
  const player4 = await ensureUser("sofia@laligadevity.com", "sofia_laliga", "DemoUser!2026", "PLAYER");

  // 5. Realistic Matches for Matchdays 1–5 (3 finished, 1 upcoming open, 1 future)
  const existingMatches = await db
    .select()
    .from(matches)
    .where(eq(matches.seasonId, season.id));

  if (existingMatches.length === 0) {
    const now = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const hourMs = 60 * 60 * 1000;

    const getTeamId = (slug: string) => teamBySlug.get(slug)!.id;

    // Deterministic round-robin pairings using all 20 teams (10 matches per matchday)
    const slugs = LA_LIGA_TEAMS.map((t) => t.slug);
    const createPairingsForMd = (mdOffset: number): Array<[string, string]> => {
      const list = [...slugs];
      // Simple circle rotation
      for (let r = 0; r < mdOffset; r++) {
        const last = list.pop()!;
        list.splice(1, 0, last);
      }
      const pairs: Array<[string, string]> = [];
      for (let i = 0; i < 10; i++) {
        const a = list[i]!;
        const b = list[19 - i]!;
        pairs.push(mdOffset % 2 === 0 ? [a, b] : [b, a]);
      }
      return pairs;
    };

    const scorePatterns: Array<[number, number]> = [
      [2, 1],
      [3, 0],
      [1, 1],
      [0, 2],
      [2, 0],
      [1, 2],
      [3, 1],
      [0, 0],
      [2, 2],
      [1, 0],
    ];

    const createdMatchList: Array<{
      id: string;
      mdNumber: number;
      homeScore: number | null;
      awayScore: number | null;
      status: "FINISHED" | "SCHEDULED";
      isFeatured: boolean;
    }> = [];

    for (let mdNum = 1; mdNum <= 5; mdNum++) {
      const md = mdByNumber.get(mdNum)!;
      const isFinished = mdNum <= 3;
      const pairs = createPairingsForMd(mdNum - 1);

      // Force El Clásico as featured in Matchday 4 (upcoming open)
      if (mdNum === 4) {
        const clasicoIdx = pairs.findIndex(
          ([h, a]) =>
            (h === "real-madrid" && a === "fc-barcelona") ||
            (h === "fc-barcelona" && a === "real-madrid"),
        );
        if (clasicoIdx === -1) {
          pairs[0] = ["real-madrid", "fc-barcelona"];
        }
      }

      for (let i = 0; i < pairs.length; i++) {
        const [homeSlug, awaySlug] = pairs[i]!;
        if (homeSlug === awaySlug) continue;

        let kickoffAt: Date;
        if (mdNum <= 3) {
          kickoffAt = new Date(now - (28 - mdNum * 7) * dayMs + i * 2 * hourMs);
        } else if (mdNum === 4) {
          // Open for predictions (starts in 10 hours to 3 days -> triggers 24h alert too!)
          kickoffAt = new Date(now + (10 + i * 5) * hourMs);
        } else {
          kickoffAt = new Date(now + (10 * dayMs + i * 3 * hourMs));
        }

        const isFeatured =
          (mdNum === 1 && i === 0) ||
          (mdNum === 2 && i === 0) ||
          (mdNum === 3 && i === 0) ||
          (mdNum === 4 &&
            ((homeSlug === "real-madrid" && awaySlug === "fc-barcelona") || i === 0));

        const pattern = scorePatterns[(i + mdNum * 3) % scorePatterns.length]!;
        const homeScore = isFinished ? pattern[0] : null;
        const awayScore = isFinished ? pattern[1] : null;

        const [inserted] = await db
          .insert(matches)
          .values({
            seasonId: season.id,
            matchdayId: md.id,
            homeTeamId: getTeamId(homeSlug),
            awayTeamId: getTeamId(awaySlug),
            kickoffAt,
            status: isFinished ? "FINISHED" : "SCHEDULED",
            homeScore,
            awayScore,
            isFeatured,
          })
          .returning();

        createdMatchList.push({
          id: inserted!.id,
          mdNumber: mdNum,
          homeScore,
          awayScore,
          status: isFinished ? "FINISHED" : "SCHEDULED",
          isFeatured,
        });
      }
    }

    // 6. Seed realistic predictions for demo users (Matchdays 1–3 finished + some in MD 4 for live consensus)
    const demoPlayers = [player1, player2, player3, player4, adminUser];
    for (let uIdx = 0; uIdx < demoPlayers.length; uIdx++) {
      const user = demoPlayers[uIdx]!;
      for (const mdNum of [1, 2, 3, 4]) {
        const md = mdByNumber.get(mdNum)!;
        const mdMatches = createdMatchList.filter((m) => m.mdNumber === mdNum);

        for (let mIdx = 0; mIdx < mdMatches.length; mIdx++) {
          const m = mdMatches[mIdx]!;
          // Leave some MD4 matches unpredicted for admin so they can test saving
          if (mdNum === 4 && user.id === adminUser.id) continue;

          let pHome: number;
          let pAway: number;

          if (m.status === "FINISHED" && m.homeScore !== null && m.awayScore !== null) {
            const roll = (uIdx * 7 + mIdx * 3 + mdNum) % 5;
            if (roll === 0) {
              pHome = m.homeScore;
              pAway = m.awayScore;
            } else if (roll === 1) {
              pHome = Math.min(5, m.homeScore + 1);
              pAway = Math.min(5, m.awayScore + 1);
            } else if (roll === 2) {
              pHome = m.homeScore + 2;
              pAway = m.awayScore;
            } else {
              pHome = (mIdx + uIdx) % 3;
              pAway = (mIdx + 1) % 3;
            }
          } else {
            pHome = (uIdx + mIdx + 1) % 4;
            pAway = (mIdx + uIdx) % 3;
          }

          await db
            .insert(predictions)
            .values({
              userId: user.id,
              matchId: m.id,
              seasonId: season.id,
              matchdayId: md.id,
              predictedHome: pHome,
              predictedAway: pAway,
              isWildcard: mIdx === 0 && (uIdx % 2 === 0 || mdNum === 3),
            })
            .onConflictDoNothing();
        }
      }
    }
  }

  // 7. Sample private league
  const [existingLeague] = await db
    .select()
    .from(privateLeagues)
    .where(eq(privateLeagues.inviteCode, "LD-DEMO-2026"))
    .limit(1);

  if (!existingLeague) {
    const [league] = await db
      .insert(privateLeagues)
      .values({
        seasonId: season.id,
        name: "Peña Laligadevity",
        description: "Liga de amigos para predecir toda la temporada 2026/27.",
        inviteCode: "LD-DEMO-2026",
        createdByUserId: player1.id,
      })
      .returning();

    for (const u of [player1, player2, player3, player4]) {
      await db
        .insert(privateLeagueMembers)
        .values({ leagueId: league!.id, userId: u.id })
        .onConflictDoNothing();
    }
  }

  // 8. Recalculate leaderboard & badges deterministically
  const recalc = await recalculateSeason(season.id, adminUser.id, "initial_seed");
  console.log("✅ Seed completed:", recalc);
  console.log(`   Admin login: ${adminEmail} / ${adminPassword}`);
  console.log(`   Demo player: carlos@laligadevity.com / DemoUser!2026`);
}

seed()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDbPool();
  });
