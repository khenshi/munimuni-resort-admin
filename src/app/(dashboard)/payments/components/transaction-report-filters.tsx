"use client";
import { useState } from "react";
import { Input, Select } from "@/components/ui";
import { ReportFilters, type OverviewFilters } from "./overview-display";
import { overviewDateRange } from "./overview-presentation";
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
  function view(values: PaymentFilterValues): OverviewFilters {
    return {
      from: values.from,
      to: values.to,
      source: (values.source || "ALL") as OverviewFilters["source"],
      method: values.method as OverviewFilters["method"],
    };
  }
  return (
    <div className="mb-4">
      <ReportFilters
        draft={view(draft)}
        filters={view(filters)}
        loading={loading}
        formError={error}
        onDraft={(value) => {
          setError(null);
          setDraft((current) => ({
            ...current,
            ...value,
            source: value.source === "ALL" ? "" : value.source,
          }));
        }}
        onPreset={(preset) => {
          const next = { ...draft, ...overviewDateRange(preset) };
          setDraft(next);
          setError(null);
          onApply(next);
        }}
        onApply={(event) => {
          event.preventDefault();
          if (draft.from && draft.to && draft.from > draft.to) {
            setError("End date must be on or after start date.");
            return;
          }
          setError(null);
          onApply(draft);
        }}
        onClear={() => {
          onPageSearchChange("");
          const next = initialTransactionFilters();
          setDraft(next);
          setError(null);
          onApply(next);
        }}
        extraEdited={
          draft.status !== filters.status || draft.kind !== filters.kind
        }
        extraControls={
          <div className="grid items-end gap-3 border-t border-border-soft pt-4 sm:grid-cols-2 xl:grid-cols-4">
            <label className="flex min-w-0 flex-col gap-1.5 text-xs leading-5 font-medium text-muted-foreground">
              Status
              <Select
                className="h-10 min-w-0"
                aria-label="Status"
                value={draft.status}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
              >
                {Object.entries(statuses).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex min-w-0 flex-col gap-1.5 text-xs leading-5 font-medium text-muted-foreground">
              Transaction type
              <Select
                className="h-10 min-w-0"
                aria-label="Transaction"
                value={draft.kind}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    kind: event.target.value,
                  }))
                }
              >
                {Object.entries(kinds).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </label>
            <label className="flex min-w-0 flex-col gap-1.5 text-xs leading-5 font-medium text-muted-foreground sm:col-span-2">
              Search this page
              <Input
                className="h-10 min-w-0"
                type="search"
                value={pageSearch}
                maxLength={100}
                onChange={(event) => onPageSearchChange(event.target.value)}
                placeholder="Transaction, booking or rental reference"
                aria-describedby="transaction-search-scope"
              />
            </label>
            <p
              id="transaction-search-scope"
              className="text-xs text-muted-foreground sm:col-span-2 xl:col-span-4"
            >
              Reference search matches the loaded page only. The other filters
              apply to all transactions.
            </p>
          </div>
        }
      />
    </div>
  );
}
