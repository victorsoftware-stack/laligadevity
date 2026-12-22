"use client";

import React from "react";
import { Award, TrendingUp } from "lucide-react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useApp } from "@/components/layout/AppProvider";

const LINE_COLORS = ["#FF4B44", "#10B981", "#38BDF8", "#F59E0B", "#A78BFA", "#EC4899"];

export interface LeaderboardPayload {
  latestMatchdayNumber: number | null;
  rows: Array<{
    userId: string;
    username: string;
    rankPosition: number;
    totalPoints: number;
    matchdayPoints: number;
    exactHits: number;
    diffHits: number;
    resultHits: number;
    totalGoalError: number;
    badges: string[];
  }>;
  evolution: Array<Record<string, string | number>>;
  players: string[];
}

export function LeaderboardView({
  data,
  titleOverride,
}: {
  data: LeaderboardPayload;
  titleOverride?: string;
}) {
  const { t } = useApp();

  const badgeLabel = (code: string) => {
    const map = t.badges as Record<string, string>;
    return map[code] ?? code;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
          {titleOverride ?? t.leaderboard.title}
        </h1>
        <p className="mt-1 text-sm text-muted">{t.leaderboard.subtitle}</p>
      </div>

      {data.rows.length === 0 ? (
        <div className="card-surface rounded-2xl p-8 text-center text-sm text-muted">
          {t.leaderboard.noData}
        </div>
      ) : (
        <>
          <div className="card-surface overflow-hidden rounded-2xl shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[660px] text-left text-sm">
                <thead className="border-b border-[var(--border-color)] bg-[var(--bg-subtle)] text-[11px] font-bold uppercase tracking-wider text-muted">
                  <tr>
                    <th className="px-4 py-3 text-center w-12">{t.leaderboard.rank}</th>
                    <th className="px-4 py-3">{t.leaderboard.player}</th>
                    <th className="px-3 py-3 text-center">{t.leaderboard.totalPts}</th>
                    <th className="px-3 py-3 text-center">{t.leaderboard.mdPts}</th>
                    <th className="px-3 py-3 text-center">{t.leaderboard.exact}</th>
                    <th className="px-3 py-3 text-center">{t.leaderboard.diff}</th>
                    <th className="px-3 py-3 text-center">{t.leaderboard.res}</th>
                    <th className="px-3 py-3 text-center">{t.leaderboard.error}</th>
                    <th className="px-4 py-3">{t.leaderboard.badges}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {data.rows.map((r) => (
                    <tr key={r.userId} className="hover:bg-[var(--bg-subtle)]/50">
                      <td className="px-4 py-3 text-center font-black">
                        {r.rankPosition === 1
                          ? "🥇"
                          : r.rankPosition === 2
                            ? "🥈"
                            : r.rankPosition === 3
                              ? "🥉"
                              : r.rankPosition}
                      </td>
                      <td className="px-4 py-3 font-bold">@{r.username}</td>
                      <td className="px-3 py-3 text-center text-base font-black text-[#FF4B44] tabular-nums">
                        {r.totalPoints}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums font-semibold">
                        +{r.matchdayPoints}
                      </td>
                      <td className="px-3 py-3 text-center tabular-nums">{r.exactHits}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{r.diffHits}</td>
                      <td className="px-3 py-3 text-center tabular-nums">{r.resultHits}</td>
                      <td className="px-3 py-3 text-center tabular-nums text-muted">
                        {r.totalGoalError}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {r.badges.map((b) => (
                            <span
                              key={b}
                              className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400"
                            >
                              <Award className="h-3 w-3" />
                              {badgeLabel(b)}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {data.evolution.length > 0 && (
            <section className="card-surface rounded-2xl p-5 shadow-sm">
              <h2 className="mb-4 flex items-center gap-2 text-base font-bold">
                <TrendingUp className="h-4 w-4 text-[#FF4B44]" />
                {t.leaderboard.evolutionTitle}
              </h2>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.evolution}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="matchday" fontSize={12} />
                    <YAxis
                      reversed
                      allowDecimals={false}
                      domain={[1, Math.max(2, data.players.length)]}
                      fontSize={12}
                    />
                    <Tooltip />
                    <Legend />
                    {data.players.slice(0, 6).map((player, idx) => (
                      <Line
                        key={player}
                        type="monotone"
                        dataKey={player}
                        stroke={LINE_COLORS[idx % LINE_COLORS.length]}
                        strokeWidth={2.5}
                        dot={{ r: 4 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
