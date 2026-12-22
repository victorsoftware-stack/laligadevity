"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, Upload } from "lucide-react";
import { useApp } from "@/components/layout/AppProvider";

interface AdminOverview {
  season: {
    id: string;
    name: string;
    officialChampionTeamId: string | null;
    officialPichichiName: string | null;
  };
  teams: Array<{ id: string; name: string; slug: string }>;
  matches: Array<{
    id: string;
    matchdayNumber: number;
    homeTeam: string;
    awayTeam: string;
    kickoffAt: string;
    status: "SCHEDULED" | "LIVE" | "FINISHED" | "POSTPONED" | "CANCELLED";
    homeScore: number | null;
    awayScore: number | null;
    isFeatured: boolean;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    actorUsername: string | null;
    createdAt: string;
  }>;
}

export function AdminPanel() {
  const { user, t } = useApp();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [importJson, setImportJson] = useState("");
  const [champId, setChampId] = useState("");
  const [pichichi, setPichichi] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      const json: AdminOverview = await res.json();
      setData(json);
      setChampId(json.season.officialChampionTeamId ?? "");
      setPichichi(json.season.officialPichichiName ?? "");
    }
  }, []);

  useEffect(() => {
    if (user?.role === "ADMIN") {
      load();
    }
  }, [user, load]);

  if (!user || user.role !== "ADMIN") {
    return (
      <div className="card-surface mx-auto max-w-md rounded-2xl p-8 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-rose-500" />
        <p className="mt-3 text-sm font-bold">403 — Admin role required</p>
      </div>
    );
  }

  const updateMatch = async (
    id: string,
    payload: {
      status: string;
      homeScore: number | null;
      awayScore: number | null;
      isFeatured: boolean;
    },
  ) => {
    setFeedback(null);
    const res = await fetch(`/api/admin/matches/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error ?? t.common.error);
    } else {
      setFeedback(`Updated & recalculated (${json.recalculation?.updatedPredictions ?? 0} predictions changed).`);
      load();
    }
  };

  const triggerRecalc = async () => {
    const res = await fetch("/api/admin/recalculate", { method: "POST" });
    const json = await res.json();
    setFeedback(res.ok ? "Season recalculated idempotently." : json.error);
    load();
  };

  const handleImport = async () => {
    if (!data) return;
    try {
      const parsedMatches = JSON.parse(importJson);
      const res = await fetch("/api/admin/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seasonId: data.season.id, matches: parsedMatches }),
      });
      const json = await res.json();
      setFeedback(res.ok ? `Imported ${json.inserted} matches.` : json.error);
      if (res.ok) {
        setImportJson("");
        load();
      }
    } catch {
      setFeedback("Invalid JSON format.");
    }
  };

  const saveSpecials = async () => {
    if (!data) return;
    const res = await fetch("/api/admin/specials", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        seasonId: data.season.id,
        officialChampionTeamId: champId || null,
        officialPichichiName: pichichi.trim() || null,
      }),
    });
    setFeedback(res.ok ? "Official specials saved & recalculated." : "Error saving specials.");
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-black tracking-tight sm:text-3xl">
            <ShieldCheck className="h-6 w-6 text-amber-500" />
            {t.admin.title}
          </h1>
          <p className="mt-1 text-sm text-muted">{t.admin.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={triggerRecalc}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400"
        >
          <RefreshCw className="h-4 w-4" />
          {t.admin.recalculate}
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
          {feedback}
        </div>
      )}

      {data && (
        <>
          {/* Match Score Management */}
          <div className="card-surface overflow-hidden rounded-2xl">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-[var(--border-color)] bg-[var(--bg-subtle)] uppercase text-muted">
                  <tr>
                    <th className="px-3 py-2.5">J</th>
                    <th className="px-3 py-2.5">Match</th>
                    <th className="px-3 py-2.5">Status</th>
                    <th className="px-3 py-2.5 text-center">Score</th>
                    <th className="px-3 py-2.5 text-center">{t.admin.featured}</th>
                    <th className="px-3 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-color)]">
                  {data.matches.slice(0, 50).map((m) => (
                    <MatchAdminRow key={m.id} match={m} onSave={updateMatch} label={t.admin.updateMatch} />
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Batch JSON Import */}
            <div className="card-surface space-y-3 rounded-2xl p-5">
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Upload className="h-4 w-4 text-[#FF4B44]" /> {t.admin.importTitle}
              </h2>
              <textarea
                rows={4}
                value={importJson}
                onChange={(e) => setImportJson(e.target.value)}
                placeholder='[{"matchdayNumber":6,"homeSlug":"real-madrid","awaySlug":"sevilla","kickoffAt":"2026-10-01T19:00:00Z"}]'
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] p-3 font-mono text-xs outline-none focus:border-[#FF4B44]"
              />
              <button
                type="button"
                onClick={handleImport}
                className="btn-primary rounded-xl px-4 py-2 text-xs font-bold"
              >
                {t.admin.importBtn}
              </button>
            </div>

            {/* Official Season Specials */}
            <div className="card-surface space-y-3 rounded-2xl p-5">
              <h2 className="text-sm font-bold">{t.admin.specialsTitle}</h2>
              <select
                value={champId}
                onChange={(e) => setChampId(e.target.value)}
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
              >
                <option value="">{t.specials.selectTeam}</option>
                {data.teams.map((tm) => (
                  <option key={tm.id} value={tm.id}>
                    {tm.name}
                  </option>
                ))}
              </select>
              <input
                value={pichichi}
                onChange={(e) => setPichichi(e.target.value)}
                placeholder={t.specials.pichichi}
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={saveSpecials}
                className="btn-primary rounded-xl px-4 py-2 text-xs font-bold"
              >
                {t.match.save}
              </button>
            </div>
          </div>

          {/* Audit Logs */}
          <div className="card-surface rounded-2xl p-5">
            <h2 className="mb-3 text-sm font-bold">{t.admin.auditTitle}</h2>
            <div className="space-y-1.5 text-xs">
              {data.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--bg-subtle)] px-3 py-2"
                >
                  <span className="font-mono font-bold text-[#FF4B44]">{log.action}</span>
                  <span className="text-muted">
                    {log.actorUsername ?? "system"} ·{" "}
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function MatchAdminRow({
  match,
  onSave,
  label,
}: {
  match: AdminOverview["matches"][number];
  onSave: (
    id: string,
    payload: {
      status: string;
      homeScore: number | null;
      awayScore: number | null;
      isFeatured: boolean;
    },
  ) => void;
  label: string;
}) {
  const [status, setStatus] = useState(match.status);
  const [h, setH] = useState(match.homeScore !== null ? String(match.homeScore) : "");
  const [a, setA] = useState(match.awayScore !== null ? String(match.awayScore) : "");
  const [feat, setFeat] = useState(match.isFeatured);

  return (
    <tr>
      <td className="px-3 py-2 font-bold">J{match.matchdayNumber}</td>
      <td className="px-3 py-2 font-semibold">
        {match.homeTeam} vs {match.awayTeam}
      </td>
      <td className="px-3 py-2">
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof match.status)}
          className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2 py-1 text-xs"
        >
          {["SCHEDULED", "LIVE", "FINISHED", "POSTPONED", "CANCELLED"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </td>
      <td className="px-3 py-2">
        <div className="flex items-center justify-center gap-1">
          <input
            type="number"
            min={0}
            max={20}
            value={h}
            onChange={(e) => setH(e.target.value)}
            className="w-10 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] py-1 text-center"
          />
          <span>-</span>
          <input
            type="number"
            min={0}
            max={20}
            value={a}
            onChange={(e) => setA(e.target.value)}
            className="w-10 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] py-1 text-center"
          />
        </div>
      </td>
      <td className="px-3 py-2 text-center">
        <input
          type="checkbox"
          checked={feat}
          onChange={(e) => setFeat(e.target.checked)}
        />
      </td>
      <td className="px-3 py-2 text-right">
        <button
          type="button"
          onClick={() =>
            onSave(match.id, {
              status,
              homeScore: h === "" ? null : Number(h),
              awayScore: a === "" ? null : Number(a),
              isFeatured: feat,
            })
          }
          className="rounded-lg bg-[#FF4B44] px-3 py-1 text-[11px] font-bold text-white"
        >
          {label}
        </button>
      </td>
    </tr>
  );
}
