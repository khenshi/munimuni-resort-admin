"use client";

import { useState } from "react";
import { Button, Card, Input, Select } from "@/components/ui";
import { overviewDateRange, type DatePreset } from "./overview-presentation";
import {
  emptyPaymentFilters,
  type PaymentFilterValues,
} from "./payment-filters";

export function initialTransactionFilters(): PaymentFilterValues {
  return { ...emptyPaymentFilters, ...overviewDateRange("year") };
}
const statuses = { ALL: "All statuses", ACTIVE: "Recorded", VOIDED: "Voided" };
const kinds = {
  "": "All transactions",
  PAYMENT: "Payments",
  REFUND: "Refunds",
};
const sources = {
  "": "All sources",
  BOOKING: "Bookings",
  EQUIPMENT_RENTAL: "Equipment rentals",
};
const methods = {
  "": "All payment methods",
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  E_WALLET: "E-wallet",
  CARD: "Card",
  OTHER: "Other",
};

export function TransactionReportFilters({
  filters,
  loading,
  onApply,
  pageSearch,
  onPageSearchChange,
}: {
  filters: PaymentFilterValues;
  loading: boolean;
  pageSearch: string;
  onPageSearchChange: (value: string) => void;
  onApply: (filters: PaymentFilterValues) => void;
}) {
  const [draft, setDraft] = useState(filters);
  const [error, setError] = useState<string | null>(null);
  const [preset, setPreset] = useState<DatePreset>(() => {
    for (const candidate of ["year", "month", "week", "today"] as const) {
      const range = overviewDateRange(candidate);
      if (filters.from === range.from && filters.to === range.to)
        return candidate;
    }
    return "custom";
  });
  const edited = JSON.stringify(draft) !== JSON.stringify(filters);
  function update(key: keyof PaymentFilterValues, value: string) {
    setError(null);
    setDraft((current) => ({ ...current, [key]: value }));
    if (key === "from" || key === "to") setPreset("custom");
  }
  return (
    <Card>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft.from && draft.to && draft.from > draft.to) {
            setError("End date must be on or after start date.");
            return;
          }
          setError(null);
          onApply(draft);
        }}
      >
        <div
          role="group"
          aria-label="Quick date range"
          className="flex flex-wrap gap-1.5"
        >
          {(
            [
              ["today", "Today"],
              ["week", "This Week"],
              ["month", "This Month"],
              ["year", "This Year"],
              ["custom", "Custom"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={preset === key}
              onClick={() => {
                setPreset(key);
                if (key !== "custom") {
                  const next = { ...draft, ...overviewDateRange(key) };
                  setDraft(next);
                  setError(null);
                  onApply(next);
                }
              }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-primary ${preset === key ? "border-primary/20 bg-primary-soft text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Input
            className="h-10 min-w-0 sm:col-span-2"
            aria-label="Search this page"
            type="search"
            value={pageSearch}
            maxLength={100}
            onChange={(event) => onPageSearchChange(event.target.value)}
            placeholder="Search transaction, booking or rental reference"
            aria-describedby="transaction-search-scope"
          />
          <Select
            className="h-10 min-w-0"
            aria-label="Status"
            value={draft.status}
            onChange={(event) => update("status", event.target.value)}
          >
            {Object.entries(statuses).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Select
            className="h-10 min-w-0"
            aria-label="Transaction"
            value={draft.kind}
            onChange={(event) => update("kind", event.target.value)}
          >
            {Object.entries(kinds).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto_auto]">
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-muted-foreground">
            Start date
            <Input
              className="h-10 min-w-0"
              aria-label="From"
              type="date"
              value={draft.from}
              onChange={(event) => update("from", event.target.value)}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs font-medium text-muted-foreground">
            End date
            <Input
              className="h-10 min-w-0"
              aria-label="To"
              type="date"
              min={draft.from || undefined}
              value={draft.to}
              onChange={(event) => update("to", event.target.value)}
            />
          </label>
          <Select
            className="h-10 min-w-0"
            aria-label="Source"
            value={draft.source}
            onChange={(event) => update("source", event.target.value)}
          >
            {Object.entries(sources).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Select
            className="h-10 min-w-0"
            aria-label="Method"
            value={draft.method}
            onChange={(event) => update("method", event.target.value)}
          >
            {Object.entries(methods).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          <Button
            className="h-10 justify-center"
            type="submit"
            disabled={loading}
          >
            {loading ? "Loading…" : "Apply filters"}
          </Button>
          <Button
            className="h-10 justify-center"
            variant="ghost"
            onClick={() => {
              onPageSearchChange("");
              const next = initialTransactionFilters();
              setDraft(next);
              setPreset("year");
              setError(null);
              onApply(next);
            }}
          >
            Clear
          </Button>
        </div>
        <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
          <p id="transaction-search-scope">
            Search matches this page only. Filters apply to all transactions.
          </p>
          {edited && (
            <p role="status" className="font-medium text-primary">
              Changes not applied
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
    </Card>
  );
}
