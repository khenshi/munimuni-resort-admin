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
    <div className="-mx-1 mt-[-4px] overflow-x-auto">
      <table className="w-full border-collapse text-[13.5px]">
        <thead>
          <tr className="border-b border-border">
            {headers.map((header) => (
              <th
                key={header}
                className="whitespace-nowrap px-3.5 py-2.5 text-left text-[11.5px] font-semibold tracking-[0.01em] text-muted-foreground"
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
              className={`border-b border-border-soft bg-transparent transition-colors duration-100 last:border-b-0 ${
                onRowClick
                  ? "cursor-pointer hover:bg-background focus-visible:bg-background focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
                  : "cursor-default"
              }`}
            >
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className={`px-3.5 py-3 align-middle ${
                    cellIndex === 0
                      ? "font-medium text-foreground"
                      : "font-normal text-foreground-soft"
                  }`}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 && (
        <div className="px-6 py-12 text-center text-sm text-muted-foreground">
          {emptyMessage}
        </div>
      )}
    </div>
  );
}
