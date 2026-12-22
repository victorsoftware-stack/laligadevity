"use client";

import React from "react";

export function TeamCrest({
  shortName,
  primaryColor,
  secondaryColor,
  size = 36,
}: {
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  size?: number;
}) {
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
      <path
        d="M20 6L32 10.2V21.2C32 28.8 26.8 34.4 20 37.3"
        fill="rgba(255,255,255,0.08)"
      />
      <text
        x="20"
        y="25.5"
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="800"
        fontFamily="system-ui, sans-serif"
        fill={textColor}
        letterSpacing="-0.3"
      >
        {shortName.slice(0, 3)}
      </text>
    </svg>
  );
}
