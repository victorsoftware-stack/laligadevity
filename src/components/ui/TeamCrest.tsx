"use client";

import React, { useState } from "react";

export function TeamCrest({
  slug,
  name,
  shortName,
  primaryColor,
  secondaryColor,
  size = 40,
}: {
  slug?: string;
  name?: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  size?: number;
}) {
  const [imgError, setImgError] = useState(false);

  if (slug && !imgError) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/crests/${slug}.png`}
        alt={name ?? shortName}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setImgError(true)}
        style={{ width: size, height: size }}
        className="shrink-0 object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.22)] transition-transform duration-200 group-hover:scale-105"
      />
    );
  }

  const textColor =
    secondaryColor.toUpperCase() === "#FFFFFF" ||
    secondaryColor.toUpperCase() === "#F8FAFC" ||
    secondaryColor.toUpperCase() === "#E0F2FE" ||
    secondaryColor.toUpperCase() === "#93C5FD"
      ? "#FFFFFF"
      : secondaryColor;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 44"
      fill="none"
      aria-hidden="true"
      className="shrink-0 drop-shadow-sm"
    >
      <path
        d="M20 2L36 7.5V21.5C36 31.5 29.2 38.6 20 42C10.8 38.6 4 31.5 4 21.5V7.5L20 2Z"
        fill={primaryColor}
        stroke={secondaryColor}
        strokeWidth="2.5"
      />
      <text
        x="20"
        y="25.5"
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
        fill={textColor}
      >
        {shortName.slice(0, 3)}
      </text>
    </svg>
  );
}
