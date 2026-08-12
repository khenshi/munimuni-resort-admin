"use client";

import { FC } from "react";

export const ActionBtn: FC<{
  label: string;
  onClick?: () => void;
  color?: string;
}> = ({ label, onClick, color = "#1470af" }) => (
  <button
    type="button"
    onClick={onClick}
    style={{
      fontSize: 12.5,
      color,
      fontWeight: 600,
      background: "none",
      border: "none",
      cursor: "pointer",
      padding: "2px 0",
      fontFamily: "Figtree, system-ui, sans-serif",
      letterSpacing: "-0.01em",
    }}
  >
    {label}
  </button>
);
