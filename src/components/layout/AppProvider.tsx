"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { getDictionary, type AppLocale, type Dictionary } from "@/lib/i18n/dictionaries";

export interface ClientUser {
  id: string;
  email: string;
  username: string;
  role: "ADMIN" | "PLAYER";
  locale: "es" | "en";
  theme: "light" | "dark" | "system";
}

interface AppContextValue {
  user: ClientUser | null;
  setUser: (u: ClientUser | null) => void;
  locale: AppLocale;
  setLocale: (l: AppLocale) => void;
  t: Dictionary;
  theme: "light" | "dark";
  toggleTheme: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  initialUser,
  children,
}: {
  initialUser: ClientUser | null;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<ClientUser | null>(initialUser);
  const [locale, setLocaleState] = useState<AppLocale>(initialUser?.locale ?? "es");
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  useEffect(() => {
    const savedLocale = localStorage.getItem("laligadevity_locale");
    if (savedLocale === "es" || savedLocale === "en") {
      setLocaleState(savedLocale);
    }

    const savedTheme = localStorage.getItem("laligadevity_theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      setTheme(savedTheme);
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    } else {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const next = prefersDark ? "dark" : "light";
      setTheme(next);
      document.documentElement.classList.toggle("dark", next === "dark");
    }
  }, []);

  const setLocale = (next: AppLocale) => {
    setLocaleState(next);
    localStorage.setItem("laligadevity_locale", next);
    document.cookie = `laligadevity_locale=${next}; path=/; max-age=31536000; SameSite=Lax`;
    if (user) {
      fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale: next }),
      }).catch(() => {});
    }
  };

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    localStorage.setItem("laligadevity_theme", next);
    document.documentElement.classList.toggle("dark", next === "dark");
    if (user) {
      fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: next }),
      }).catch(() => {});
    }
  };

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        locale,
        setLocale,
        t: getDictionary(locale),
        theme,
        toggleTheme,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
