"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Globe,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  Trophy,
  X,
} from "lucide-react";
import { useApp } from "./AppProvider";

export function Navbar() {
  const { user, setUser, locale, setLocale, theme, toggleTheme, t } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [
    { href: "/", label: t.nav.predictions },
    { href: "/standings", label: t.nav.standings },
    { href: "/leaderboard", label: t.nav.leaderboard },
    { href: "/leagues", label: t.nav.leagues },
    { href: "/specials", label: t.nav.specials },
  ];

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setMobileOpen(false);
    router.push("/");
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-color)] bg-[var(--bg-card)]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href="/"
          className="flex items-center gap-2.5 font-extrabold tracking-tight"
          onClick={() => setMobileOpen(false)}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF4B44] text-white shadow-sm shadow-[#FF4B44]/30">
            <Trophy className="h-5 w-5" />
          </span>
          <span className="text-lg sm:text-xl">
            Laliga<span className="text-[#FF4B44]">devity</span>
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary">
          {navLinks.map((link) => {
            const active =
              link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-[#FF4B44]/12 text-[#FF4B44]"
                    : "text-muted hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          {user?.role === "ADMIN" && (
            <Link
              href="/admin"
              className={`ml-1 inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                pathname.startsWith("/admin")
                  ? "bg-amber-500/15 text-amber-500"
                  : "text-amber-600 dark:text-amber-400 hover:bg-amber-500/10"
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              {t.nav.admin}
            </Link>
          )}
        </nav>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLocale(locale === "es" ? "en" : "es")}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-2.5 text-xs font-bold uppercase tracking-wide transition hover:bg-[var(--bg-subtle)]"
            title={t.lang.toggle}
            aria-label={t.lang.toggle}
          >
            <Globe className="h-3.5 w-3.5" />
            {locale}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-color)] transition hover:bg-[var(--bg-subtle)]"
            title={t.theme.toggle}
            aria-label={t.theme.toggle}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-700" />
            )}
          </button>

          <div className="hidden items-center gap-2 sm:flex">
            {user ? (
              <>
                <span className="rounded-lg bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-bold">
                  @{user.username}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[var(--border-color)] px-3 text-xs font-semibold transition hover:bg-[var(--bg-subtle)]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t.nav.logout}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-muted transition hover:text-[var(--text-primary)]"
                >
                  {t.nav.login}
                </Link>
                <Link
                  href="/register"
                  className="btn-primary rounded-lg px-3.5 py-2 text-sm font-bold shadow-sm"
                >
                  {t.nav.register}
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-color)] lg:hidden"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-[var(--border-color)] bg-[var(--bg-card)] px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => {
              const active =
                link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-semibold ${
                    active ? "bg-[#FF4B44]/12 text-[#FF4B44]" : "hover:bg-[var(--bg-subtle)]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-amber-500"
              >
                <ShieldCheck className="h-4 w-4" />
                {t.nav.admin}
              </Link>
            )}
            <div className="mt-3 flex flex-col gap-2 border-t border-[var(--border-color)] pt-3 sm:hidden">
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-color)] px-3 py-2.5 text-sm font-semibold"
                >
                  <LogOut className="h-4 w-4" />
                  @{user.username} · {t.nav.logout}
                </button>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg border border-[var(--border-color)] px-3 py-2.5 text-center text-sm font-semibold"
                  >
                    {t.nav.login}
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="btn-primary rounded-lg px-3 py-2.5 text-center text-sm font-bold"
                  >
                    {t.nav.register}
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
