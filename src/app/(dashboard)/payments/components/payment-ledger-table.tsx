"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  ActionButton,
  ActionPill,
  Button,
  Card,
  Dialog,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  TablePagination,
  DEFAULT_PAGE_SIZE,
  StatusBadge,
  TruncatedText,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { listPaymentLedger } from "@/lib/payments/payment-ledger-api";
import type {
  PaymentLedgerEntry,
  PaymentLedgerList,
} from "@/lib/payments/types";
import {
  PaymentFilters,
  emptyPaymentFilters,
  paymentFilterQuery,
} from "./payment-filters";
import { ReservationPaymentLedgerView } from "./payment-ledger-view";

const statuses = { ACTIVE: "Recorded", VOIDED: "Voided" };
const methods = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  E_WALLET: "E-wallet",
  CARD: "Card",
  OTHER: "Other",
};
const purposes = {
  RESERVATION_INITIAL: "Initial payment",
  RESERVATION_BALANCE: "Balance payment",
  RESERVATION_ADDITIONAL: "Additional charge",
  EQUIPMENT_RENTAL: "Equipment rental",
};
const date = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Manila",
});
function money(value: string) {
  const [whole, decimals] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}

export function PaymentLedgerView() {
  const { user } = useAuth();
  const canCreate = hasPermission(user, permissions.paymentsCreate);
  const [filters, setFilters] = useState(emptyPaymentFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [result, setResult] = useState<PaymentLedgerList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PaymentLedgerEntry | null>(null);
  const [reservation, setReservation] = useState<{ id?: string } | null>(null);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true);
    setError(null);
    try {
      const response = await listPaymentLedger({
        ...paymentFilterQuery(filters),
        status:
          filters.status === "ALL"
            ? undefined
            : (filters.status as "ACTIVE" | "VOIDED"),
        kind: filters.kind ? (filters.kind as "PAYMENT" | "REFUND") : undefined,
        page,
        limit: pageSize,
      });
      if (request !== sequence.current) return;
      if (page > 1 && page > Math.max(1, response.pagination.totalPages)) {
        setPage(Math.max(1, response.pagination.totalPages));
        return;
      }
      setResult(response);
    } catch (e) {
      if (request === sequence.current)
        setError(
          e instanceof ApiRequestError
            ? e.status === 404
              ? "Payment ledger is not available yet."
              : e.message
            : "Payments could not be loaded. Try again.",
        );
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [filters, page, pageSize]);
  useEffect(() => {
    const current = sequence;
    void load();
    return () => {
      current.current++;
    };
  }, [load]);
  if (reservation)
    return (
      <div className="space-y-4">
        <Button
          variant="secondary"
          onClick={() => {
            setReservation(null);
            void load();
          }}
        >
          Back to ledger
        </Button>
        <ReservationPaymentLedgerView
          reservationId={reservation.id}
          onUpdated={load}
        />
      </div>
    );
  return (
    <div>
      <PaymentFilters
        statuses={statuses}
        transactions
        guestSearch
        disabled={loading}
        onApply={(values) => {
          setPage(1);
          setFilters(values);
        }}
      />
      {error && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive-border bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      <Card
        title="Transactions"
        action={
          canCreate ? (
            <Button size="sm" onClick={() => setReservation({})}>
              Record payment
            </Button>
          ) : undefined
        }
      >
        <Table
          label="Payment ledger"
          columns={[
            { width: 180 },
            { width: 210 },
            { width: 180 },
            { width: 160 },
            { width: 140 },
            { width: 100 },
            { width: 60, fixed: true },
          ]}
        >
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Reservation</TableHead>
              <TableHead>Transaction</TableHead>
              <TableHead>Method</TableHead>
              <TableHead numeric>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead sticky>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading || error || !result?.data.length ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-muted-foreground">
                  {loading ? (
                    <span role="status">Loading transactions…</span>
                  ) : error ? (
                    "Transactions are unavailable."
                  ) : (
                    "No transactions match these filters."
                  )}
                </TableCell>
              </TableRow>
            ) : (
              result.data.map((entry) => (
                <TableRow key={`${entry.kind}-${entry.id}`}>
                  <TableCell>
                    {date.format(new Date(entry.occurredAt))}
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold whitespace-nowrap">
                      {entry.bookingReference ?? "Unlinked payment"}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      <TruncatedText>{entry.contactName ?? "—"}</TruncatedText>
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-medium">
                      {entry.kind === "REFUND" ? "Refund" : "Payment"}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      <TruncatedText>{entry.reference}</TruncatedText>
                    </span>
                  </TableCell>
                  <TableCell>{methods[entry.method]}</TableCell>
                  <TableCell numeric className="font-medium tabular-nums">
                    {entry.kind === "REFUND" ? "−" : ""}
                    {money(entry.amount)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      tone={
                        entry.voidedAt
                          ? "neutral"
                          : entry.kind === "REFUND"
                            ? "warning"
                            : "success"
                      }
                    >
                      {entry.voidedAt ? "Voided" : "Recorded"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell sticky>
                    <ActionPill>
                      <ActionButton
                        action="view"
                        onClick={() => setSelected(entry)}
                        aria-label={`View ${entry.reference}`}
                      >
                        View
                      </ActionButton>
                    </ActionPill>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {!loading && !error && result && (
          <TablePagination
            page={page}
            pageSize={pageSize}
            total={result.pagination.total}
            totalPages={result.pagination.totalPages}
            count={result.data.length}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPage(1);
              setPageSize(size);
            }}
          />
        )}
      </Card>
      {selected && (
        <Dialog
          title={
            selected.kind === "REFUND" ? "Refund details" : "Payment details"
          }
          description={selected.reference}
          onClose={() => setSelected(null)}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={() => setSelected(null)}>
                Close
              </Button>
              {selected.reservationId && (
                <Button
                  onClick={() => {
                    setReservation({ id: selected.reservationId! });
                    setSelected(null);
                  }}
                >
                  Reservation payments
                </Button>
              )}
            </div>
          }
        >
          <dl className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
            {Object.entries({
              Reservation: selected.bookingReference ?? "—",
              Guest: selected.contactName ?? "—",
              Amount: money(selected.amount),
              Method: methods[selected.method],
              Purpose: purposes[selected.purpose],
              Date: date.format(new Date(selected.occurredAt)),
              "Recorded by": selected.recordedBy,
              "External reference": selected.externalReference ?? "—",
              Status: selected.voidedAt ? "Voided" : "Recorded",
              ...(selected.voidedAt
                ? { "Void reason": selected.voidReason ?? "—" }
                : {}),
              ...(selected.note ? { Note: selected.note } : {}),
            }).map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-sm wrap-anywhere">{value}</dd>
              </div>
            ))}
          </dl>
        </Dialog>
      )}
    </div>
  );
}
