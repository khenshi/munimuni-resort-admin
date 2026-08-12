"use client";

import { FC } from "react";

export const SectionDivider: FC<{ label: string }> = ({ label }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 12,
      margin: "28px 0 18px",
    }}
  >
    <span
      style={{
        fontSize: 12,
        fontWeight: 600,
        color: "#737373",
        whiteSpace: "nowrap",
        letterSpacing: "0.01em",
      }}
    >
      {label}
    </span>
    <div style={{ flex: 1, height: 1, background: "#e5e5e5" }} />
  </div>
);
