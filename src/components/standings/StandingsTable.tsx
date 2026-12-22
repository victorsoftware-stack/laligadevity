"use client";

import React from "react";
import { useApp } from "@/components/layout/AppProvider";
import { TeamCrest } from "@/components/ui/TeamCrest";
import type { StandingRow } from "@/domain/standings/calculator";

export function StandingsTable({ standings }: { standings: StandingRow[] }) {
  const { t } = useApp();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
          {t.standings.title}
        </h1>
        <p className="mt-1 text-sm text-muted">{t.standings.subtitle}</p>
      </div>

      <div className="card-surface overflow-hidden rounded-2xl shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="border-b border-[var(--border-color)] bg-[var(--bg-subtle)] text-[11px] font-bold uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-3 text-center w-12">{t.standings.pos}</th>
                <th className="px-4 py-3">{t.standings.team}</th>
                <th className="px-3 py-3 text-center">{t.standings.played}</th>
                <th className="px-3 py-3 text-center">{t.standings.won}</th>
                <th className="px-3 py-3 text-center">{t.standings.drawn}</th>
                <th className="px-3 py-3 text-center">{t.standings.lost}</th>
                <th className="px-3 py-3 text-center">{t.standings.gf}</th>
                <th className="px-3 py-3 text-center">{t.standings.ga}</th>
                <th className="px-3 py-3 text-center">{t.standings.gd}</th>
                <th className="px-3 py-3 text-center font-black">{t.standings.pts}</th>
                <th className="px-4 py-3 text-center">{t.standings.form}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-color)]">
              {standings.map((row) => {
                const posCls =
                  row.position <= 4
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                    : row.position <= 6
                      ? "bg-sky-500/15 text-sky-600 dark:text-sky-400"
                      : row.position >= 18
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                        : "text-muted";

                return (
                  <tr
                    key={row.teamId}
                    className="transition-colors hover:bg-[var(--bg-subtle)]/50"
                  >
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs font-extrabold ${posCls}`}
                      >
                        {row.position}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 font-bold">
                        <TeamCrest
                          slug={row.slug}
                          name={row.teamName}
                          shortName={row.shortName}
                          primaryColor={row.primaryColor}
                          secondaryColor={row.secondaryColor}
                          size={30}
                        />
                        <span>{row.teamName}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums">{row.played}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{row.won}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{row.drawn}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{row.lost}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{row.goalsFor}</td>
                    <td className="px-3 py-3 text-center tabular-nums">{row.goalsAgainst}</td>
                    <td className="px-3 py-3 text-center tabular-nums font-semibold">
                      {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                    </td>
                    <td className="px-3 py-3 text-center tabular-nums text-base font-black text-[#FF4B44]">
                      {row.points}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        {row.form.length === 0 ? (
                          <span className="text-xs text-muted">—</span>
                        ) : (
                          row.form.map((f, idx) => (
                            <span
                              key={idx}
                              className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-extrabold ${
                                f === "W"
                                  ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                  : f === "D"
                                    ? "bg-amber-500/20 text-amber-600 dark:text-amber-400"
                                    : "bg-rose-500/20 text-rose-600 dark:text-rose-400"
                              }`}
                            >
                              {f === "W"
                                ? t.standings.winLetter
                                : f === "D"
                                  ? t.standings.drawLetter
                                  : t.standings.lossLetter}
                            </span>
                          ))
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
