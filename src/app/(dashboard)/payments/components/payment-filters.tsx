"use client";

import { useState } from "react";
import { Button, Card, Input, Select } from "@/components/ui";
import type { PaymentListFilters, PaymentMethod } from "@/lib/payments/types";

export interface PaymentFilterValues {
  search: string;
  status: string;
  method: string;
  from: string;
  to: string;
  kind: string;
  source: string;
}
export const emptyPaymentFilters: PaymentFilterValues = {
  search: "",
  status: "ALL",
  method: "",
  from: "",
  to: "",
  kind: "",
  source: "",
};
export function paymentFilterQuery(
  value: PaymentFilterValues,
): PaymentListFilters {
  const query: PaymentListFilters = {
    search: value.search.trim() || undefined,
    from: value.from || undefined,
    to: value.to || undefined,
  };
  if (value.method) query.method = value.method as PaymentMethod;
  return query;
}
export function PaymentFilters({
  initialStatus = "ALL",
  statuses,
  transactions = false,
  guestSearch = false,
  showSearch = true,
  showMethod = true,
  disabled,
  onApply,
}: {
  initialStatus?: string;
  statuses: Record<string, string>;
  transactions?: boolean;
  guestSearch?: boolean;
  showSearch?: boolean;
  showMethod?: boolean;
  disabled?: boolean;
  onApply: (values: PaymentFilterValues) => void;
}) {
  const initial = { ...emptyPaymentFilters, status: initialStatus };
  const [values, setValues] = useState(initial);
  const [error, setError] = useState<string | undefined>();
  const topGridColumns = showSearch
    ? showMethod
      ? "xl:grid-cols-5"
      : "xl:grid-cols-4"
    : showMethod
      ? "xl:grid-cols-4"
      : "xl:grid-cols-3";
  const update = (key: keyof PaymentFilterValues, value: string) => {
    setValues((current) => ({ ...current, [key]: value }));
    setError(undefined);
  };
  return (
    <Card className="mb-4">
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (values.from && values.to && values.from > values.to) {
            setError("End date must be on or after start date.");
            return;
          }
          onApply(values);
        }}
      >
        <div className={`grid gap-3 md:grid-cols-2 ${topGridColumns}`}>
          {showSearch && (
            <Input
              aria-label="Search"
              placeholder={
                guestSearch ? "Reference, guest or email" : "Reference or email"
              }
              maxLength={100}
              value={values.search}
              onChange={(e) => update("search", e.target.value)}
              className="xl:col-span-2"
            />
          )}
          <Select
            aria-label="Status"
            value={values.status}
            onChange={(e) => update("status", e.target.value)}
          >
            <option value="ALL">All statuses</option>
            {Object.entries(statuses).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
          {showMethod && (
            <Select
              aria-label="Method"
              value={values.method}
              onChange={(e) => update("method", e.target.value)}
            >
              <option value="">All methods</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank transfer</option>
              <option value="E_WALLET">E-wallet</option>
              <option value="CARD">Card</option>
              <option value="OTHER">Other</option>
            </Select>
          )}
          <Button
            type="submit"
            variant="primary"
            className="justify-center"
            disabled={disabled}
          >
            Search
          </Button>
        </div>
        <div
          className={
            transactions
              ? "grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_auto]"
              : "grid gap-3 md:grid-cols-[1fr_1fr_auto]"
          }
        >
          {transactions && (
            <Select
              aria-label="Transaction"
              value={values.kind}
              onChange={(e) => update("kind", e.target.value)}
            >
              <option value="">All transactions</option>
              <option value="PAYMENT">Payments</option>
              <option value="REFUND">Refunds</option>
            </Select>
          )}
          {transactions && (
            <Select
              aria-label="Source"
              value={values.source}
              onChange={(e) => update("source", e.target.value)}
            >
              <option value="">All sources</option>
              <option value="BOOKING">Bookings</option>
              <option value="EQUIPMENT_RENTAL">Equipment rentals</option>
            </Select>
          )}
          <Input
            aria-label="From"
            type="date"
            value={values.from}
            onChange={(e) => update("from", e.target.value)}
          />
          <Input
            aria-label="To"
            type="date"
            min={values.from || undefined}
            value={values.to}
            onChange={(e) => update("to", e.target.value)}
          />
          <Button
            variant="ghost"
            disabled={disabled}
            onClick={() => {
              setValues(initial);
              setError(undefined);
              onApply(initial);
            }}
          >
            Clear filters
          </Button>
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
