"use client";

import type { KeyboardEvent, ReactNode } from "react";

interface TableProps {
  headers: string[];
  rows: ReactNode[][];
  onRowClick?: (index: number) => void;
  getRowKey?: (row: ReactNode[], index: number) => string | number;
  emptyMessage?: string;
}

export function Table({
  headers,
  rows,
  onRowClick,
  getRowKey,
  emptyMessage = "No records found",
}: TableProps) {
  function activateRow(event: KeyboardEvent, index: number) {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    onRowClick?.(index);
  }

  return (
    <div style={{ overflowX: "auto", margin: "-4px -4px 0" }}>
      <table
        style={{ width: "100%", borderCollapse: "collapse", fontSize: 13.5 }}
      >
        <thead>
          <tr style={{ borderBottom: "1px solid var(--border)" }}>
            {headers.map((header) => (
              <th
                key={header}
                style={{
                  textAlign: "left",
                  padding: "10px 14px",
                  fontWeight: 600,
                  fontSize: 11.5,
                  color: "var(--muted)",
                  whiteSpace: "nowrap",
                  letterSpacing: "0.01em",
                }}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={getRowKey?.(row, index) ?? index}
              onClick={() => onRowClick?.(index)}
              onKeyDown={(event) => activateRow(event, index)}
              tabIndex={onRowClick ? 0 : undefined}
              aria-label={onRowClick ? `Open row ${index + 1}` : undefined}
              style={{
                borderBottom:
                  index < rows.length - 1
                    ? "1px solid var(--border-soft)"
                    : "none",
                background: "transparent",
                cursor: onRowClick ? "pointer" : "default",
                transition: "background 0.1s",
              }}
              onMouseEnter={(event) => {
                if (onRowClick)
                  event.currentTarget.style.background = "var(--bg)";
              }}
              onMouseLeave={(event) => {
                event.currentTarget.style.background = "transparent";
              }}
            >
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  style={{
                    padding: "12px 14px",
                    color: cellIndex === 0 ? "var(--ink)" : "var(--ink-soft)",
                    verticalAlign: "middle",
                    fontWeight: cellIndex === 0 ? 500 : 400,
                  }}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && (
        <div
          style={{
            textAlign: "center",
            padding: "48px 24px",
            color: "var(--muted)",
            fontSize: 14,
          }}
        >
          {emptyMessage}
        </div>
      )}
    </div>
  );
}
