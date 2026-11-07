"use client";

import type { ReactNode } from "react";
import { Button, Field, Input, Select } from "@/components/ui";

export type DateRangePreset =
  | "today"
  | "yesterday"
  | "last-7-days"
  | "last-14-days"
  | "last-30-days"
  | "last-90-days"
  | "this-month"
  | "last-month"
  | "next-7-days"
  | "next-30-days"
  | "next-90-days"
  | "next-month"
  | "custom";

export const dateRangePresets: ReadonlyArray<{
  value: DateRangePreset;
  label: string;
}> = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last-7-days", label: "Last 7 days" },
  { value: "last-14-days", label: "Last 14 days" },
  { value: "last-30-days", label: "Last 30 days" },
  { value: "last-90-days", label: "Last 90 days" },
  { value: "this-month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "custom", label: "Custom range" },
];

export function manilaToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function shiftDays(value: string, amount: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

export function dateRangeForPreset(
  preset: Exclude<DateRangePreset, "custom">,
  reference = manilaToday(),
) {
  if (preset === "today") return { from: reference, to: reference };
  if (preset === "yesterday") {
    const day = shiftDays(reference, -1);
    return { from: day, to: day };
  }
  if (preset === "this-month") {
    return { from: `${reference.slice(0, 7)}-01`, to: reference };
  }
  if (preset === "last-month") {
    const firstThisMonth = `${reference.slice(0, 7)}-01`;
    const lastMonthEnd = shiftDays(firstThisMonth, -1);
    return {
      from: `${lastMonthEnd.slice(0, 7)}-01`,
      to: lastMonthEnd,
    };
  }
  if (preset === "next-month") {
    const date = new Date(`${reference.slice(0, 7)}-01T00:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + 1);
    const from = date.toISOString().slice(0, 10);
    date.setUTCMonth(date.getUTCMonth() + 1);
    return { from, to: shiftDays(date.toISOString().slice(0, 10), -1) };
  }
  if (preset.startsWith("next-")) {
    const days = Number(preset.slice(5, -5));
    return { from: reference, to: shiftDays(reference, days - 1) };
  }
  const days = Number(preset.slice(5, -5));
  return { from: shiftDays(reference, -(days - 1)), to: reference };
}

export function HrisFilterControls({
  datePreset,
  from,
  to,
  customFrom,
  customTo,
  onDatePresetChange,
  onCustomFromChange,
  onCustomToChange,
  onApplyCustomRange,
  statusLabel,
  status,
  statusOptions,
  onStatusChange,
  department,
  onClear,
  clearEnabled,
  loading,
  children,
  presets = dateRangePresets,
  rangeDescription,
}: {
  datePreset: DateRangePreset;
  from: string;
  to: string;
  customFrom: string;
  customTo: string;
  onDatePresetChange: (value: DateRangePreset) => void;
  onCustomFromChange: (value: string) => void;
  onCustomToChange: (value: string) => void;
  onApplyCustomRange: () => void;
  statusLabel: string;
  status: string;
  statusOptions: ReadonlyArray<{ value: string; label: string }>;
  onStatusChange: (value: string) => void;
  department?: ReactNode;
  onClear: () => void;
  clearEnabled: boolean;
  loading?: boolean;
  children?: ReactNode;
  presets?: ReadonlyArray<{ value: DateRangePreset; label: string }>;
  rangeDescription?: string;
}) {
  const customInvalid =
    Boolean(customFrom && customTo) && customFrom > customTo;
  const customIncomplete = !customFrom || !customTo;
  const customTooLong =
    Boolean(customFrom && customTo) &&
    (Date.parse(customTo) - Date.parse(customFrom)) / 86400000 > 92;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] gap-3">
        <Select
          aria-label="Date range"
          value={datePreset}
          disabled={loading}
          onChange={(event) =>
            onDatePresetChange(event.target.value as DateRangePreset)
          }
        >
          {presets.map((preset) => (
            <option key={preset.value} value={preset.value}>
              {preset.label}
            </option>
          ))}
        </Select>
        <Select
          aria-label={statusLabel}
          value={status}
          disabled={loading}
          onChange={(event) => onStatusChange(event.target.value)}
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.value === "ALL" ? "All statuses" : option.label}
            </option>
          ))}
        </Select>
        {department}
        {children}
      </div>
      {datePreset === "custom" && (
        <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <Field label="Start date">
            <Input
              aria-label="Custom start date"
              type="date"
              value={customFrom}
              onChange={(event) => onCustomFromChange(event.target.value)}
              disabled={loading}
            />
          </Field>
          <Field
            label="End date"
            error={
              customInvalid
                ? "End date must be on or after start date."
                : customTooLong
                  ? "Choose a date range of up to 93 days."
                  : undefined
            }
          >
            <Input
              aria-label="Custom end date"
              type="date"
              min={customFrom || undefined}
              value={customTo}
              onChange={(event) => onCustomToChange(event.target.value)}
              disabled={loading}
            />
          </Field>
          <Button
            type="button"
            onClick={onApplyCustomRange}
            disabled={
              loading || customIncomplete || customInvalid || customTooLong
            }
          >
            Apply range
          </Button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {rangeDescription ?? `Showing ${from} to ${to} in Manila time.`}
        </p>
        <Button
          type="button"
          variant="ghost"
          onClick={onClear}
          disabled={loading || !clearEnabled}
        >
          Clear filters
        </Button>
      </div>
    </div>
  );
}
