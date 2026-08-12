"use client";

import { FC } from "react";

export const StatCard: FC<{
  label: string;
  value: string | number;
  sub?: string;
  accent?: boolean;
  onClick?: () => void;
}> = ({ label, value, sub, accent, onClick }) => (
  <div
    onClick={onClick}
    role={onClick ? "button" : undefined}
    tabIndex={onClick ? 0 : undefined}
    onKeyDown={
      onClick
        ? (e) => {
            if (e.key === "Enter" || e.key === " ") onClick();
          }
        : undefined
    }
    style={{
      background: accent ? "#0a0a0a" : "#ffffff",
      border: `1px solid ${accent ? "#0a0a0a" : "#e5e5e5"}`,
      borderRadius: 12,
      padding: "18px 20px",
      cursor: onClick ? "pointer" : "default",
      transition: "box-shadow 0.15s, transform 0.15s, border-color 0.15s",
      boxShadow: accent
        ? "0 4px 16px rgba(0,0,0,0.08)"
        : "0 1px 2px rgba(0,0,0,0.04)",
      minHeight: 96,
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
    }}
    onMouseEnter={(e) => {
      if (onClick) {
        e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.08)";
        e.currentTarget.style.transform = "translateY(-1px)";
      }
    }}
    onMouseLeave={(e) => {
      if (onClick) {
        e.currentTarget.style.boxShadow = accent
          ? "0 4px 16px rgba(0,0,0,0.08)"
          : "0 1px 2px rgba(0,0,0,0.04)";
        e.currentTarget.style.transform = "none";
      }
    }}
  >
    <p
      style={{
        color: accent ? "rgba(255,255,255,0.65)" : "#737373",
        fontSize: 12,
        fontWeight: 600,
        margin: 0,
        letterSpacing: "0.01em",
      }}
      className="text-[17px]"
    >
      {label}
    </p>
    <p
      style={{
        color: accent ? "#FFFFFF" : "#0a0a0a",
        fontSize: 26,
        fontWeight: 700,
        margin: "6px 0 2px",
        lineHeight: 1.1,
        letterSpacing: "-0.03em",
        fontVariantNumeric: "tabular-nums",
      }}
      className="text-[rgb(255,_255,_255)]"
    >
      {value}
    </p>
    {sub && (
      <p
        style={{
          color: accent ? "rgba(255,255,255,0.5)" : "#737373",
          fontSize: 12,
          margin: 0,
          fontWeight: 500,
        }}
      >
        {sub}
      </p>
    )}
  </div>
);
