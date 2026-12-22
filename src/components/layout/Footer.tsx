"use client";

import React from "react";
import { useApp } from "./AppProvider";

export function Footer() {
  const { t } = useApp();
  return (
    <footer className="mt-16 border-t border-[var(--border-color)] bg-[var(--bg-card)]/70 py-8">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-center text-xs text-muted sm:flex-row sm:px-6 sm:text-left lg:px-8">
        <p>
          <span className="font-bold text-[var(--text-primary)]">{t.brand}</span> —{" "}
          {t.tagline}
        </p>
        <p>{t.common.disclaimer}</p>
      </div>
    </footer>
  );
}
