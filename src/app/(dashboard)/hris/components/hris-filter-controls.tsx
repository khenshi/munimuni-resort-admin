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
}) {
  const customInvalid =
    Boolean(customFrom && customTo) && customFrom > customTo;
  const customIncomplete = !customFrom || !customTo;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-52 flex-1 sm:max-w-xs">
          <Field label="Date range">
            <Select
              aria-label="Date range"
              value={datePreset}
              disabled={loading}
              onChange={(event) =>
                onDatePresetChange(event.target.value as DateRangePreset)
              }
            >
              {dateRangePresets.map((preset) => (
                <option key={preset.value} value={preset.value}>
                  {preset.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {department}
        {children}
        {clearEnabled && (
          <Button
            type="button"
            variant="ghost"
            onClick={onClear}
            disabled={loading}
          >
            Clear filters
          </Button>
        )}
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
            disabled={loading || customIncomplete || customInvalid}
          >
            Apply range
          </Button>
        </div>
      )}
      <div>
        <span className="mb-2 block text-[12.5px] font-semibold text-foreground-soft">
          {statusLabel}
        </span>
        <div
          role="group"
          aria-label={`${statusLabel} filter`}
          className="flex flex-wrap gap-1.5"
        >
          {statusOptions.map((option) => {
            const selected = status === option.value;
            return (
              <Button
                key={option.value}
                type="button"
                size="sm"
                variant={selected ? "soft-primary" : "action-segment"}
                aria-pressed={selected}
                disabled={loading}
                onClick={() => onStatusChange(option.value)}
                className="min-h-9"
              >
                {option.label}
              </Button>
            );
          })}
        </div>
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        Showing {from} to {to} in Manila time.
      </p>
    </div>
  );
}
