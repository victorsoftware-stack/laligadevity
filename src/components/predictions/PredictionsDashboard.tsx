"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Sparkles,
  Star,
  Trophy,
  Users,
} from "lucide-react";
import { useApp } from "@/components/layout/AppProvider";
import { TeamCrest } from "@/components/ui/TeamCrest";

interface TeamSummary {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  primaryColor: string;
  secondaryColor: string;
}

interface TeamContext {
  position: number;
  points: number;
  form: Array<"W" | "D" | "L">;
  goalsForAvg: number;
  goalsAgainstAvg: number;
}

interface MatchItem {
  id: string;
  kickoffAt: string;
  status: "SCHEDULED" | "LIVE" | "FINISHED" | "POSTPONED" | "CANCELLED";
  homeScore: number | null;
  awayScore: number | null;
  isFeatured: boolean;
  locked: boolean;
  publicPicksAllowed: boolean;
  homeTeam: TeamSummary | null;
  awayTeam: TeamSummary | null;
  homeContext: TeamContext | null;
  awayContext: TeamContext | null;
  consensus: {
    totalPredictions: number;
    homeWinPct: number;
    drawPct: number;
    awayWinPct: number;
  };
  myPrediction: {
    predictedHome: number;
    predictedAway: number;
    isWildcard: boolean;
    pointsAwarded: number;
    outcomeCategory: "EXACT" | "GOAL_DIFF" | "RESULT" | "MISS" | "PENDING";
  } | null;
  communityPicks: Array<{
    username: string;
    predictedHome: number;
    predictedAway: number;
    isWildcard: boolean;
    pointsAwarded: number;
    outcomeCategory: string;
  }>;
}

interface MatchdayPayload {
  season: { id: string; name: string };
  serverNowUtc: string;
  matchdays: Array<{ number: number; name: string; status: string }>;
  selectedMatchday: { id: string; number: number; name: string; status: string };
  pendingNext24hCount: number;
  summary: { points: number; exact: number; hits: number; isFinished: boolean };
  matches: MatchItem[];
}

function FormPills({
  form,
  labels,
}: {
  form: Array<"W" | "D" | "L">;
  labels: { winLetter: string; drawLetter: string; lossLetter: string };
}) {
  if (!form.length) return <span className="text-[11px] text-muted">—</span>;
  return (
    <div className="flex items-center gap-1">
      {form.map((f, idx) => {
        const cls =
          f === "W"
            ? "bg-emerald-500/20 text-emerald-600 dark:text-emerald-400"
            : f === "D"
              ? "bg-amber-500/20 text-amber-600 dark:text-amber-400"
              : "bg-rose-500/20 text-rose-600 dark:text-rose-400";
        const letter =
          f === "W" ? labels.winLetter : f === "D" ? labels.drawLetter : labels.lossLetter;
        return (
          <span
            key={idx}
            className={`inline-flex h-5 w-5 items-center justify-center rounded text-[10px] font-extrabold ${cls}`}
          >
            {letter}
          </span>
        );
      })}
    </div>
  );
}

function CountdownBadge({ kickoffAt, nowMs }: { kickoffAt: string; nowMs: number }) {
  const { t } = useApp();
  const diffMs = new Date(kickoffAt).getTime() - 5 * 60_000 - nowMs;
  if (diffMs <= 0) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/15 px-2.5 py-0.5 text-[11px] font-bold text-muted">
        <Lock className="h-3 w-3" /> {t.match.locked}
      </span>
    );
  }
  const totalSec = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const label = days > 0 ? `${days}d ${hours}h` : `${hours}h ${mins}m`;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
      <Clock className="h-3 w-3" /> {t.match.closesIn} {label}
    </span>
  );
}

function MatchCard({
  match,
  nowMs,
  onSaved,
}: {
  match: MatchItem;
  nowMs: number;
  onSaved: () => void;
}) {
  const { user, locale, t } = useApp();
  const [homeVal, setHomeVal] = useState<string>(
    match.myPrediction ? String(match.myPrediction.predictedHome) : "",
  );
  const [awayVal, setAwayVal] = useState<string>(
    match.myPrediction ? String(match.myPrediction.predictedAway) : "",
  );
  const [wildcard, setWildcard] = useState<boolean>(match.myPrediction?.isWildcard ?? false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [showCommunity, setShowCommunity] = useState(false);

  useEffect(() => {
    setHomeVal(match.myPrediction ? String(match.myPrediction.predictedHome) : "");
    setAwayVal(match.myPrediction ? String(match.myPrediction.predictedAway) : "");
    setWildcard(match.myPrediction?.isWildcard ?? false);
  }, [match.id, match.myPrediction]);

  const localKickoff = new Intl.DateTimeFormat(locale === "en" ? "en-US" : "es-ES", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(match.kickoffAt));

  const handleSave = async () => {
    if (!user) return;
    if (homeVal === "" || awayVal === "") return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/predictions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matchId: match.id,
          predictedHome: Number(homeVal),
          predictedAway: Number(awayVal),
          isWildcard: wildcard,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ ok: false, msg: json.error ?? t.common.error });
      } else {
        setFeedback({ ok: true, msg: t.match.saved });
        onSaved();
      }
    } catch {
      setFeedback({ ok: false, msg: t.common.error });
    } finally {
      setSaving(false);
    }
  };

  const outcomeBadgeCls =
    match.myPrediction?.outcomeCategory === "EXACT"
      ? "bg-emerald-500/15 text-emerald-500"
      : match.myPrediction?.outcomeCategory === "GOAL_DIFF"
        ? "bg-sky-500/15 text-sky-500"
        : match.myPrediction?.outcomeCategory === "RESULT"
          ? "bg-amber-500/15 text-amber-500"
          : "bg-slate-500/15 text-muted";

  return (
    <article
      className={`group card-surface relative overflow-hidden rounded-2xl transition-all duration-200 hover:-translate-y-0.5 ${
        match.isFeatured ? "ring-1 ring-[#FF4B44]/50" : ""
      }`}
    >
      {/* Dual-club broadcast accent strip */}
      <div
        className="h-1 w-full"
        style={{
          background: `linear-gradient(90deg, ${match.homeTeam?.primaryColor ?? "#FF4B44"} 0%, ${match.awayTeam?.primaryColor ?? "#10B981"} 100%)`,
        }}
      />
      <div className="p-4 sm:p-5">
      {/* Top Meta Row */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold capitalize text-muted">{localKickoff}</span>
          {match.isFeatured && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FF4B44]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#FF4B44]">
              <Flame className="h-3 w-3" /> {t.match.featured}
            </span>
          )}
        </div>
        <div>
          {match.status === "FINISHED" ? (
            <span className="rounded-full bg-slate-500/15 px-2.5 py-0.5 text-[11px] font-bold text-muted">
              {t.match.finished}
            </span>
          ) : match.status === "LIVE" ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FF4B44] px-2.5 py-0.5 text-[11px] font-bold text-white">
              ● {t.match.live}
            </span>
          ) : (
            <CountdownBadge kickoffAt={match.kickoffAt} nowMs={nowMs} />
          )}
        </div>
      </div>

      {/* Matchup & Score Inputs */}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5">
        {/* Home */}
        <div className="flex flex-col items-center text-center sm:flex-row sm:justify-end sm:text-right sm:gap-3">
          <div className="order-2 sm:order-1">
            <p className="text-sm font-bold sm:text-base">{match.homeTeam?.name}</p>
            {match.homeContext && (
              <p className="text-[11px] text-muted">
                #{match.homeContext.position} · {match.homeContext.points} pts
              </p>
            )}
          </div>
          {match.homeTeam && (
            <div className="order-1 sm:order-2">
              <TeamCrest
                slug={match.homeTeam.slug}
                name={match.homeTeam.name}
                shortName={match.homeTeam.shortName}
                primaryColor={match.homeTeam.primaryColor}
                secondaryColor={match.homeTeam.secondaryColor}
                size={50}
              />
            </div>
          )}
        </div>

        {/* Center scoreboard / inputs */}
        <div className="flex flex-col items-center gap-1.5">
          {match.status === "FINISHED" || match.status === "LIVE" ? (
            <div className="flex items-center gap-2 rounded-xl bg-[var(--bg-subtle)] px-4 py-2 text-2xl font-black tabular-nums">
              <span>{match.homeScore ?? "-"}</span>
              <span className="text-sm text-muted">-</span>
              <span>{match.awayScore ?? "-"}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={20}
                inputMode="numeric"
                aria-label={`${match.homeTeam?.name} score`}
                disabled={match.locked || !user}
                value={homeVal}
                onChange={(e) => setHomeVal(e.target.value)}
                placeholder="–"
                className="h-12 w-12 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] text-center text-xl font-black tabular-nums outline-none focus:border-[#FF4B44] focus:ring-2 focus:ring-[#FF4B44]/20 disabled:opacity-60 sm:w-14"
              />
              <span className="font-bold text-muted">:</span>
              <input
                type="number"
                min={0}
                max={20}
                inputMode="numeric"
                aria-label={`${match.awayTeam?.name} score`}
                disabled={match.locked || !user}
                value={awayVal}
                onChange={(e) => setAwayVal(e.target.value)}
                placeholder="–"
                className="h-12 w-12 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] text-center text-xl font-black tabular-nums outline-none focus:border-[#FF4B44] focus:ring-2 focus:ring-[#FF4B44]/20 disabled:opacity-60 sm:w-14"
              />
            </div>
          )}

          {match.myPrediction && (match.status === "FINISHED" || match.status === "LIVE") && (
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-muted">
                {t.match.yourPick}:{" "}
                <strong className="text-[var(--text-primary)]">
                  {match.myPrediction.predictedHome}-{match.myPrediction.predictedAway}
                </strong>
              </span>
              {match.status === "FINISHED" && (
                <span className={`rounded-full px-2 py-0.5 font-bold ${outcomeBadgeCls}`}>
                  +{match.myPrediction.pointsAwarded} {t.match.pointsEarned}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Away */}
        <div className="flex flex-col items-center text-center sm:flex-row sm:justify-start sm:text-left sm:gap-3">
          {match.awayTeam && (
            <TeamCrest
              slug={match.awayTeam.slug}
              name={match.awayTeam.name}
              shortName={match.awayTeam.shortName}
              primaryColor={match.awayTeam.primaryColor}
              secondaryColor={match.awayTeam.secondaryColor}
              size={50}
            />
          )}
          <div>
            <p className="text-sm font-bold sm:text-base">{match.awayTeam?.name}</p>
            {match.awayContext && (
              <p className="text-[11px] text-muted">
                #{match.awayContext.position} · {match.awayContext.points} pts
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Actions for open match */}
      {!match.locked && user && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)] pt-3">
          <button
            type="button"
            onClick={() => setWildcard((w) => !w)}
            title={t.match.wildcardInfo}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              wildcard
                ? "bg-amber-500 text-slate-950 shadow-sm"
                : "border border-[var(--border-color)] text-muted hover:text-[var(--text-primary)]"
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${wildcard ? "fill-current" : ""}`} />
            {wildcard ? t.match.wildcardActive : t.match.wildcard}
          </button>

          <div className="flex items-center gap-2">
            {feedback && (
              <span
                className={`text-xs font-semibold ${
                  feedback.ok ? "text-emerald-500" : "text-rose-500"
                }`}
              >
                {feedback.msg}
              </span>
            )}
            <button
              type="button"
              disabled={saving || homeVal === "" || awayVal === ""}
              onClick={handleSave}
              className="btn-primary rounded-lg px-4 py-1.5 text-xs font-bold shadow-sm"
            >
              {saving ? t.match.saving : t.match.save}
            </button>
          </div>
        </div>
      )}

      {!match.locked && !user && (
        <div className="mt-4 border-t border-[var(--border-color)] pt-3 text-center text-xs text-muted">
          <Link href="/login" className="font-bold text-[#FF4B44] hover:underline">
            {t.nav.login}
          </Link>{" "}
          /{" "}
          <Link href="/register" className="font-bold text-[#FF4B44] hover:underline">
            {t.nav.register}
          </Link>{" "}
          — {t.tagline}
        </div>
      )}

      {/* Tactical Prediction Assistant (Last 5 form + Goal Avg + Community Consensus) */}
      <div className="mt-4 rounded-xl bg-[var(--bg-subtle)] p-3 text-xs">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wider text-[10px] text-muted">
            <Sparkles className="h-3 w-3 text-[#FF4B44]" />
            {t.match.tacticalAssistant}
          </span>
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-muted">
            <Users className="h-3 w-3" />
            {match.consensus.totalPredictions} {t.match.predictionsCount}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-semibold">{match.homeTeam?.shortName}</span>
            <span className="text-[10px] text-muted">
              {match.homeContext
                ? `${match.homeContext.goalsForAvg}/${match.homeContext.goalsAgainstAvg}`
                : "—"}
            </span>
            <FormPills
              form={match.homeContext?.form ?? []}
              labels={t.standings}
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-semibold">{match.awayTeam?.shortName}</span>
            <span className="text-[10px] text-muted">
              {match.awayContext
                ? `${match.awayContext.goalsForAvg}/${match.awayContext.goalsAgainstAvg}`
                : "—"}
            </span>
            <FormPills
              form={match.awayContext?.form ?? []}
              labels={t.standings}
            />
          </div>
        </div>

        {/* Community Consensus Bar */}
        <div className="mt-3">
          {match.consensus.totalPredictions > 0 ? (
            <>
              <div className="mb-1 flex justify-between text-[11px] font-bold tabular-nums">
                <span className="text-emerald-600 dark:text-emerald-400">
                  {t.match.home} {match.consensus.homeWinPct}%
                </span>
                <span className="text-amber-600 dark:text-amber-400">
                  {t.match.draw} {match.consensus.drawPct}%
                </span>
                <span className="text-sky-600 dark:text-sky-400">
                  {t.match.away} {match.consensus.awayWinPct}%
                </span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-300/40 dark:bg-slate-700/60">
                <div
                  className="bg-emerald-500 transition-all"
                  style={{ width: `${match.consensus.homeWinPct}%` }}
                />
                <div
                  className="bg-amber-400 transition-all"
                  style={{ width: `${match.consensus.drawPct}%` }}
                />
                <div
                  className="bg-sky-500 transition-all"
                  style={{ width: `${match.consensus.awayWinPct}%` }}
                />
              </div>
            </>
          ) : (
            <p className="text-center text-[11px] text-muted">{t.match.noConsensusYet}</p>
          )}
        </div>

        {/* Individual picks privacy notice / reveal toggle */}
        <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border-color)]/60 pt-2 text-[11px]">
          {match.publicPicksAllowed && match.communityPicks.length > 0 ? (
            <button
              type="button"
              onClick={() => setShowCommunity((s) => !s)}
              className="inline-flex items-center gap-1 font-semibold text-[#FF4B44] hover:underline"
            >
              <BarChart3 className="h-3 w-3" />
              {t.match.revealTitle} ({match.communityPicks.length})
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-muted">
              <Lock className="h-3 w-3" /> {t.match.hiddenBeforeKickoff}
            </span>
          )}
        </div>

        {showCommunity && match.publicPicksAllowed && (
          <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {match.communityPicks.map((cp) => (
              <div
                key={cp.username}
                className="flex items-center justify-between rounded-lg bg-[var(--bg-card)] px-2 py-1 text-[11px]"
              >
                <span className="truncate font-semibold">@{cp.username}</span>
                <span className="font-black tabular-nums">
                  {cp.predictedHome}-{cp.predictedAway}
                  {cp.isWildcard ? " ★" : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      </div>
    </article>
  );
}

export function PredictionsDashboard({
  initialData,
}: {
  initialData: MatchdayPayload | null;
}) {
  const { user, t } = useApp();
  const [data, setData] = useState<MatchdayPayload | null>(initialData);
  const [selectedMd, setSelectedMd] = useState<number>(
    initialData?.selectedMatchday.number ?? 4,
  );
  const [loading, setLoading] = useState(false);
  const [nowMs, setNowMs] = useState<number>(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const loadMatchday = useCallback(async (mdNumber: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/matchdays?number=${mdNumber}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = (await res.json()) as MatchdayPayload;
        setData(json);
        setSelectedMd(mdNumber);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="card-surface relative overflow-hidden rounded-3xl p-6 sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#FF4B44]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl"
        />
        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FF4B44]/12 px-3 py-1 text-xs font-bold text-[#FF4B44]">
              <Trophy className="h-3.5 w-3.5" /> {t.hero.eyebrow}
            </span>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl lg:text-[2.6rem] lg:leading-[1.1]">
              {t.hero.title}
            </h1>
            <p className="text-sm text-muted sm:text-base">{t.hero.subtitle}</p>

            {/* Real La Liga Crests Strip */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {[
                { slug: "real-madrid", short: "RMA" },
                { slug: "fc-barcelona", short: "FCB" },
                { slug: "atletico-madrid", short: "ATM" },
                { slug: "athletic-club", short: "ATH" },
                { slug: "real-betis", short: "BET" },
                { slug: "sevilla", short: "SEV" },
                { slug: "villarreal", short: "VIL" },
                { slug: "real-sociedad", short: "RSO" },
              ].map((c) => (
                <div
                  key={c.slug}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--bg-subtle)]/90 p-1.5 ring-1 ring-[var(--border-color)] transition hover:scale-110"
                >
                  <TeamCrest
                    slug={c.slug}
                    shortName={c.short}
                    primaryColor="#1E293B"
                    secondaryColor="#FFFFFF"
                    size={28}
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="#matchday-section"
                className="btn-primary rounded-xl px-5 py-2.5 text-sm font-bold shadow-md shadow-[#FF4B44]/25"
              >
                {t.hero.ctaPrimary}
              </a>
              <Link
                href="/standings"
                className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-5 py-2.5 text-sm font-bold transition hover:bg-[var(--bg-subtle)]"
              >
                {t.hero.ctaSecondary}
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:min-w-[290px]">
            {[
              { label: t.stats.matchdays, val: "38" },
              { label: t.stats.teams, val: "20" },
              { label: t.common.exactRule.split(":")[0]!, val: "5 pts" },
              { label: t.match.wildcard, val: "x2" },
            ].map((s) => (
              <div
                key={s.label}
                className="rounded-2xl border border-[var(--border-color)]/70 bg-[var(--bg-subtle)]/80 p-4 text-center backdrop-blur-sm"
              >
                <p className="text-2xl font-black tabular-nums text-[#FF4B44]">{s.val}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-muted">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Scoring Rules compact strip */}
      <section className="card-surface flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl px-4 py-3 text-xs text-muted">
        <strong className="text-[var(--text-primary)]">{t.common.scoringRules}:</strong>
        <span>• {t.common.exactRule}</span>
        <span>• {t.common.diffRule}</span>
        <span>• {t.common.resultRule}</span>
        <span>• {t.common.featuredRule}</span>
        <span>• {t.common.wildcardRule}</span>
      </section>

      {!data ? (
        <div className="card-surface rounded-2xl p-8 text-center text-sm text-muted">
          No active season data found. Configure <code>DATABASE_URL</code> and run the seed script.
        </div>
      ) : (
        <div id="matchday-section" className="space-y-4">
          {/* Matchday selector + Alerts */}
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2">
              {data.matchdays.map((md) => (
                <button
                  key={md.number}
                  type="button"
                  onClick={() => loadMatchday(md.number)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                    selectedMd === md.number
                      ? "bg-[#FF4B44] text-white shadow-sm"
                      : "card-surface text-muted hover:text-[var(--text-primary)]"
                  }`}
                >
                  {t.common.matchday} {md.number}
                </button>
              ))}
            </div>

            {loading && (
              <span className="text-xs font-semibold text-muted">{t.common.loading}</span>
            )}
          </div>

          {/* Pending alert for logged-in users */}
          {user && data.selectedMatchday.status !== "FINISHED" && (
            <div
              className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-xs font-semibold ${
                data.pendingNext24hCount > 0
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                  : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
              }`}
            >
              {data.pendingNext24hCount > 0 ? (
                <>
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    {t.match.pendingAlertPrefix} <strong>{data.pendingNext24hCount}</strong>{" "}
                    {t.match.pendingAlertSuffix}
                  </span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{t.match.noPendingAlert}</span>
                </>
              )}
            </div>
          )}

          {/* Finished matchday summary card */}
          {user && data.summary.isFinished && (
            <div className="card-surface grid grid-cols-3 gap-3 rounded-2xl p-4 text-center">
              <div>
                <p className="text-2xl font-black text-[#FF4B44]">{data.summary.points}</p>
                <p className="text-[11px] font-semibold text-muted">
                  {t.match.summaryPoints}
                </p>
              </div>
              <div>
                <p className="text-2xl font-black text-emerald-500">{data.summary.exact}</p>
                <p className="text-[11px] font-semibold text-muted">
                  {t.match.summaryExact}
                </p>
              </div>
              <div>
                <p className="text-2xl font-black text-sky-500">{data.summary.hits}</p>
                <p className="text-[11px] font-semibold text-muted">
                  {t.match.summaryHits}
                </p>
              </div>
            </div>
          )}

          {/* Match cards grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {data.matches.map((match) => (
              <MatchCard
                key={match.id}
                match={match}
                nowMs={nowMs}
                onSaved={() => loadMatchday(selectedMd)}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
