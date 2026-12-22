"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, Plus, UserPlus, Users } from "lucide-react";
import { useApp } from "@/components/layout/AppProvider";
import {
  LeaderboardView,
  type LeaderboardPayload,
} from "@/components/leaderboard/LeaderboardView";

interface LeagueItem {
  id: string;
  name: string;
  description: string;
  inviteCode: string;
  memberCount: number;
}

export function LeaguesView() {
  const { user, t } = useApp();
  const [leagues, setLeagues] = useState<LeagueItem[]>([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedLeague, setSelectedLeague] = useState<LeagueItem | null>(null);
  const [leagueBoard, setLeagueBoard] = useState<LeaderboardPayload | null>(null);

  const loadLeagues = useCallback(async () => {
    if (!user) return;
    const res = await fetch("/api/leagues", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setLeagues(json.leagues ?? []);
    }
  }, [user]);

  useEffect(() => {
    loadLeagues();
  }, [loadLeagues]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/leagues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error ?? t.common.error);
      return;
    }
    setName("");
    setDescription("");
    loadLeagues();
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = await fetch("/api/leagues/join", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ inviteCode }),
    });
    const json = await res.json();
    if (!res.ok) {
      setFeedback(json.error ?? t.common.error);
      return;
    }
    setInviteCode("");
    loadLeagues();
  };

  const openLeagueRanking = async (league: LeagueItem) => {
    setSelectedLeague(league);
    const res = await fetch(`/api/leaderboard?leagueId=${league.id}`, {
      cache: "no-store",
    });
    if (res.ok) {
      setLeagueBoard(await res.json());
    }
  };

  const copyCode = async (league: LeagueItem) => {
    await navigator.clipboard.writeText(league.inviteCode);
    setCopiedId(league.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  if (!user) {
    return (
      <div className="card-surface mx-auto max-w-lg rounded-2xl p-8 text-center">
        <h1 className="text-xl font-black">{t.leagues.title}</h1>
        <p className="mt-2 text-sm text-muted">{t.leagues.subtitle}</p>
        <Link
          href="/login"
          className="btn-primary mt-5 inline-flex rounded-xl px-5 py-2.5 text-sm font-bold"
        >
          {t.nav.login}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
          {t.leagues.title}
        </h1>
        <p className="mt-1 text-sm text-muted">{t.leagues.subtitle}</p>
      </div>

      {feedback && (
        <div className="rounded-xl bg-rose-500/15 px-4 py-2.5 text-xs font-semibold text-rose-500">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <form onSubmit={handleCreate} className="card-surface space-y-3 rounded-2xl p-5">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Plus className="h-4 w-4 text-[#FF4B44]" /> {t.leagues.createTitle}
          </h2>
          <input
            required
            minLength={3}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.leagues.nameLabel}
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm outline-none focus:border-[#FF4B44]"
          />
          <input
            maxLength={240}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={t.leagues.descLabel}
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm outline-none focus:border-[#FF4B44]"
          />
          <button
            type="submit"
            className="btn-primary rounded-xl px-4 py-2 text-sm font-bold"
          >
            {t.leagues.createBtn}
          </button>
        </form>

        <form onSubmit={handleJoin} className="card-surface space-y-3 rounded-2xl p-5">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <UserPlus className="h-4 w-4 text-emerald-500" /> {t.leagues.joinTitle}
          </h2>
          <input
            required
            value={inviteCode}
            onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
            placeholder="LD-DEMO-2026"
            className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 font-mono text-sm uppercase outline-none focus:border-[#FF4B44]"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-emerald-700"
          >
            {t.leagues.joinBtn}
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {leagues.length === 0 ? (
          <p className="text-sm text-muted">{t.leagues.empty}</p>
        ) : (
          leagues.map((lg) => (
            <div
              key={lg.id}
              className={`card-surface flex flex-col justify-between gap-4 rounded-2xl p-5 ${
                selectedLeague?.id === lg.id ? "ring-2 ring-[#FF4B44]" : ""
              }`}
            >
              <div>
                <h3 className="text-lg font-extrabold">{lg.name}</h3>
                {lg.description && (
                  <p className="mt-1 text-xs text-muted">{lg.description}</p>
                )}
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-muted">
                    <Users className="h-3.5 w-3.5" />
                    {lg.memberCount} {t.leagues.members}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyCode(lg)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-[11px] font-bold hover:text-[#FF4B44]"
                  >
                    {copiedId === lg.id ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" /> {t.leagues.copied}
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" /> {lg.inviteCode}
                      </>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => openLeagueRanking(lg)}
                  className="w-full rounded-xl border border-[var(--border-color)] py-2 text-xs font-bold transition hover:bg-[var(--bg-subtle)]"
                >
                  {t.nav.leaderboard}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {selectedLeague && leagueBoard && (
        <LeaderboardView
          data={leagueBoard}
          titleOverride={`${selectedLeague.name} — ${t.nav.leaderboard}`}
        />
      )}
    </div>
  );
}
