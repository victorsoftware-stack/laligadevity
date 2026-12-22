"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Award, Lock, Trophy } from "lucide-react";
import { useApp } from "@/components/layout/AppProvider";

interface SpecialsPayload {
  season: {
    id: string;
    name: string;
    specialLockAt: string;
    isLocked: boolean;
    officialChampionTeamId: string | null;
    officialPichichiName: string | null;
  };
  teams: Array<{ id: string; name: string; shortName: string }>;
  mySpecial: {
    predictedChampionTeamId: string | null;
    predictedPichichiName: string | null;
    championPoints: number;
    pichichiPoints: number;
  } | null;
}

export function SpecialsView() {
  const { user, locale, t } = useApp();
  const [data, setData] = useState<SpecialsPayload | null>(null);
  const [champId, setChampId] = useState("");
  const [pichichi, setPichichi] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    fetch("/api/specials", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: SpecialsPayload | null) => {
        if (!json) return;
        setData(json);
        setChampId(json.mySpecial?.predictedChampionTeamId ?? "");
        setPichichi(json.mySpecial?.predictedPichichiName ?? "");
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setStatus(null);
    const res = await fetch("/api/specials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        seasonId: data.season.id,
        predictedChampionTeamId: champId || null,
        predictedPichichiName: pichichi.trim() || null,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setStatus({ ok: false, msg: json.error ?? t.common.error });
    } else {
      setStatus({ ok: true, msg: t.match.saved });
    }
  };

  if (!data) {
    return (
      <div className="card-surface rounded-2xl p-8 text-center text-sm text-muted">
        {t.common.loading}
      </div>
    );
  }

  const lockLabel = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-ES", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(data.season.specialLockAt));

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
          {t.specials.title}
        </h1>
        <p className="mt-1 text-sm text-muted">{t.specials.subtitle}</p>
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--bg-subtle)] px-3 py-1 text-xs font-semibold text-muted">
          <Lock className="h-3.5 w-3.5" />
          {data.season.isLocked ? t.specials.locked : `${t.specials.lockAt}: ${lockLabel}`}
        </p>
      </div>

      <form onSubmit={handleSave} className="card-surface space-y-5 rounded-2xl p-6">
        <div>
          <label className="mb-1.5 flex items-center gap-2 text-sm font-bold">
            <Trophy className="h-4 w-4 text-amber-500" />
            {t.specials.champion} (+25 pts)
          </label>
          <select
            disabled={!user || data.season.isLocked}
            value={champId}
            onChange={(e) => setChampId(e.target.value)}
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm outline-none focus:border-[#FF4B44] disabled:opacity-60"
          >
            <option value="">{t.specials.selectTeam}</option>
            {data.teams.map((tm) => (
              <option key={tm.id} value={tm.id}>
                {tm.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-2 text-sm font-bold">
            <Award className="h-4 w-4 text-[#FF4B44]" />
            {t.specials.pichichi} (+15 pts)
          </label>
          <input
            disabled={!user || data.season.isLocked}
            value={pichichi}
            onChange={(e) => setPichichi(e.target.value)}
            maxLength={80}
            placeholder={t.specials.pichichiPlaceholder}
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm outline-none focus:border-[#FF4B44] disabled:opacity-60"
          />
        </div>

        {status && (
          <p
            className={`text-xs font-bold ${
              status.ok ? "text-emerald-500" : "text-rose-500"
            }`}
          >
            {status.msg}
          </p>
        )}

        {user ? (
          <button
            type="submit"
            disabled={data.season.isLocked}
            className="btn-primary w-full rounded-xl py-2.5 text-sm font-bold"
          >
            {t.specials.saveBtn}
          </button>
        ) : (
          <Link
            href="/login"
            className="btn-primary block w-full rounded-xl py-2.5 text-center text-sm font-bold"
          >
            {t.nav.login}
          </Link>
        )}
      </form>
    </div>
  );
}
