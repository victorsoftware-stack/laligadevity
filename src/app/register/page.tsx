"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Trophy } from "lucide-react";
import { useApp } from "@/components/layout/AppProvider";

export default function RegisterPage() {
  const { setUser, locale, t } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, username, password, locale }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? t.auth.errorGeneric);
      } else {
        setUser(json.user);
        router.push("/");
        router.refresh();
      }
    } catch {
      setError(t.auth.errorGeneric);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-8">
      <div className="card-surface rounded-3xl p-7 shadow-sm">
        <div className="mb-6 text-center">
          <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF4B44] text-white shadow-md shadow-[#FF4B44]/25">
            <Trophy className="h-6 w-6" />
          </span>
          <h1 className="text-2xl font-black">{t.auth.registerTitle}</h1>
          <p className="mt-1 text-xs text-muted">{t.auth.registerSubtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-bold">{t.auth.username}</label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={28}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm outline-none focus:border-[#FF4B44]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">{t.auth.email}</label>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm outline-none focus:border-[#FF4B44]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold">{t.auth.password}</label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm outline-none focus:border-[#FF4B44]"
            />
          </div>

          {error && (
            <p className="rounded-xl bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-500">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary w-full rounded-xl py-2.5 text-sm font-bold shadow-sm"
          >
            {loading ? t.common.loading : t.auth.submitRegister}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-muted">
          {t.auth.hasAccount}{" "}
          <Link href="/login" className="font-bold text-[#FF4B44] hover:underline">
            {t.nav.login}
          </Link>
        </p>
      </div>
    </div>
  );
}
