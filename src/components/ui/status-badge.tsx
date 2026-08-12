"use client";

import { FC } from "react";

/* Monochrome status chips; accent blue only for live/in-progress states */
const g = { bg: "#f5f5f5", text: "#171717", dot: "#171717" };
const m = { bg: "#f5f5f5", text: "#525252", dot: "#737373" };
const a = { bg: "#e8f2f9", text: "#1470af", dot: "#1470af" };
const e = { bg: "#fef2f2", text: "#b91c1c", dot: "#b91c1c" };

const statusMap: Record<string, { bg: string; text: string; dot: string }> = {
  Available: g,
  "In Stock": g,
  Active: g,
  Confirmed: g,
  "Fully Paid": g,
  Completed: g,
  Returned: g,
  Present: g,
  Resolved: g,
  "Checked Out": g,
  Ready: g,
  Occupied: a,
  "In-House": a,
  "In Progress": a,
  "Check-in": a,
  Working: a,
  Upcoming: a,
  "On Leave": a,
  "Partially Paid": m,
  Pending: m,
  "Low Stock": m,
  Cleaning: m,
  Late: m,
  Reserved: m,
  "Check-out": m,
  Overdue: e,
  "Out of Stock": e,
  Cancelled: e,
  Maintenance: e,
  Absent: e,
  Damaged: e,
  Urgent: e,
};

export const StatusBadge: FC<{ status: string }> = ({ status }) => {
  const style = statusMap[status] ?? {
    bg: "#f0f0f0",
    text: "#737373",
    dot: "#737373",
  };
  return (
    <span
      style={{
        background: style.bg,
        color: style.text,
        fontSize: 12,
        fontWeight: 600,
        padding: "3px 9px 3px 7px",
        borderRadius: 999,
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        whiteSpace: "nowrap",
        letterSpacing: "-0.01em",
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: style.dot,
          flexShrink: 0,
        }}
      />

      {status}
    </span>
  );
};
