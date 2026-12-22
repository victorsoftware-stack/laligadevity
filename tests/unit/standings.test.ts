import { describe, expect, it } from "vitest";
import { computeConsensus } from "@/domain/consensus/aggregate";
import { computeStandings } from "@/domain/standings/calculator";

describe("Standings & Consensus", () => {
  const teams = [
    {
      id: "t1",
      name: "Real Madrid",
      shortName: "RMA",
      slug: "real-madrid",
      crestSvgKey: "rma",
      primaryColor: "#000",
      secondaryColor: "#fff",
    },
    {
      id: "t2",
      name: "FC Barcelona",
      shortName: "FCB",
      slug: "fc-barcelona",
      crestSvgKey: "fcb",
      primaryColor: "#00f",
      secondaryColor: "#f00",
    },
  ];

  it("computes points, goal difference, and W/D/L form accurately", () => {
    const rows = computeStandings(teams, [
      {
        id: "m1",
        homeTeamId: "t1",
        awayTeamId: "t2",
        homeScore: 2,
        awayScore: 1,
        kickoffAt: new Date("2026-09-01T19:00:00Z"),
      },
      {
        id: "m2",
        homeTeamId: "t2",
        awayTeamId: "t1",
        homeScore: 1,
        awayScore: 1,
        kickoffAt: new Date("2026-09-08T19:00:00Z"),
      },
    ]);

    expect(rows[0]?.shortName).toBe("RMA");
    expect(rows[0]?.points).toBe(4);
    expect(rows[0]?.form).toEqual(["W", "D"]);
    expect(rows[1]?.shortName).toBe("FCB");
    expect(rows[1]?.points).toBe(1);
    expect(rows[1]?.form).toEqual(["L", "D"]);
  });

  it("aggregates community consensus percentages summing to 100", () => {
    const c = computeConsensus([
      { predictedHome: 2, predictedAway: 0 },
      { predictedHome: 1, predictedAway: 0 },
      { predictedHome: 1, predictedAway: 1 },
      { predictedHome: 0, predictedAway: 2 },
    ]);
    expect(c.totalPredictions).toBe(4);
    expect(c.homeWinPct).toBe(50);
    expect(c.drawPct).toBe(25);
    expect(c.awayWinPct).toBe(25);
  });
});
