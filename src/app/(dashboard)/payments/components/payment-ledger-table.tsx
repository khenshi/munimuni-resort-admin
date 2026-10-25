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
  Input,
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
import { listRevenueTransactions } from "@/lib/revenue/revenue-api";
import type {
  RevenueTransaction,
  RevenueSourceFilter,
  RevenueTransactionsResponse,
} from "@/lib/revenue/types";
import type { PaymentMethod } from "@/lib/payments/types";
import { PaymentFilters, emptyPaymentFilters } from "./payment-filters";
import { ReservationPaymentLedgerView } from "./payment-ledger-view";

const statuses = { ACTIVE: "Recorded", VOIDED: "Voided" };
const methods = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  E_WALLET: "E-wallet",
  CARD: "Card",
  OTHER: "Other",
};
const sources = {
  BOOKING: "Booking",
  EQUIPMENT_RENTAL: "Equipment rental",
};
const date = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Manila",
});

function money(value: string) {
  const negative = value.startsWith("-");
  const absolute = negative ? value.slice(1) : value;
  const [whole, decimals] = absolute.split(".");
  return `${negative ? "−" : ""}₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}

function transactionDirection(kind: string) {
  return kind === "PAYMENT" ? "IN" : kind === "REFUND" ? "OUT" : undefined;
}

function accountLabel(entry: RevenueTransaction) {
  const snapshot = entry.receivingAccountSnapshot;
  return snapshot ? `${snapshot.institution} · ${snapshot.accountName}` : "—";
}

export function PaymentLedgerView() {
  const { user } = useAuth();
  const canCreate = hasPermission(user, permissions.paymentsCreate);
  const canReadReservationHistory = hasPermission(
    user,
    permissions.paymentsRead,
  );
  const [filters, setFilters] = useState(emptyPaymentFilters);
  const [pageSearch, setPageSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [result, setResult] = useState<RevenueTransactionsResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<RevenueTransaction | null>(null);
  const [reservation, setReservation] = useState<{ id?: string } | null>(null);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    const request = ++sequence.current;
    setLoading(true);
    setError(null);
    try {
      const response = await listRevenueTransactions({
        from: filters.from || undefined,
        to: filters.to || undefined,
        method: filters.method ? (filters.method as PaymentMethod) : undefined,
        source: filters.source
          ? (filters.source as RevenueSourceFilter)
          : undefined,
        status:
          filters.status === "ALL"
            ? undefined
            : (filters.status as "ACTIVE" | "VOIDED"),
        direction: transactionDirection(filters.kind),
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
            ? e.status === 403
              ? "You do not have permission to view revenue transactions."
              : e.status === 503
                ? "Revenue transactions are temporarily unavailable while the ledger is being completed."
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

  const term = pageSearch.trim().toLocaleLowerCase();
  const visibleTransactions =
    result?.data.filter(
      (entry) =>
        !term ||
        [
          entry.reference,
          entry.paymentReference,
          entry.bookingReference,
          entry.rentalReference,
          methods[entry.method],
          statuses[entry.status],
          entry.amount,
        ].some((value) => value?.toLocaleLowerCase().includes(term)),
    ) ?? [];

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
        showSearch={false}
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
        title="Revenue transactions"
        action={
          canCreate ? (
            <Button size="sm" onClick={() => setReservation({})}>
              Record payment
            </Button>
          ) : undefined
        }
      >
        <label className="mb-4 block max-w-md text-xs font-semibold text-muted-foreground">
          Search this page
          <Input
            type="search"
            value={pageSearch}
            maxLength={100}
            onChange={(event) => setPageSearch(event.target.value)}
            placeholder="Transaction, booking or rental reference"
            className="mt-1.5"
          />
          <span className="mt-1.5 block font-normal">
            Searches the loaded page only. Date, source, method and status
            filters apply to all transactions.
          </span>
        </label>
        <Table
          label="Revenue transactions"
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
              <TableHead>Reservation or rental</TableHead>
              <TableHead>Transaction</TableHead>
              <TableHead>Method</TableHead>
              <TableHead numeric>Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead sticky>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading || error || !visibleTransactions.length ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-muted-foreground">
                  {loading ? (
                    <span role="status">Loading transactions…</span>
                  ) : error ? (
                    "Transactions are unavailable."
                  ) : term ? (
                    "No transactions on this page match your search."
                  ) : (
                    "No transactions match these filters."
                  )}
                </TableCell>
              </TableRow>
            ) : (
              visibleTransactions.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>
                    {date.format(new Date(entry.movementAt))}
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold whitespace-nowrap">
                      {entry.bookingReference ??
                        entry.rentalReference ??
                        "Unlinked transaction"}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {sources[entry.source]}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-medium">
                      {entry.direction === "OUT" ? "Refund" : "Receipt"}
                    </span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      <TruncatedText>{entry.reference}</TruncatedText>
                    </span>
                  </TableCell>
                  <TableCell>{methods[entry.method]}</TableCell>
                  <TableCell numeric className="font-medium tabular-nums">
                    {money(entry.amount)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      tone={
                        entry.status === "VOIDED" || !entry.includedInTotals
                          ? "neutral"
                          : entry.direction === "OUT"
                            ? "warning"
                            : "success"
                      }
                    >
                      {entry.status === "VOIDED"
                        ? "Voided"
                        : entry.includedInTotals
                          ? "Included"
                          : "Excluded"}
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
            selected.direction === "OUT"
              ? "Refund transaction details"
              : "Receipt transaction details"
          }
          description={selected.reference}
          onClose={() => setSelected(null)}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={() => setSelected(null)}>
                Close
              </Button>
              {selected.reservationId && canReadReservationHistory && (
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
              Rental: selected.rentalReference ?? "—",
              Source: sources[selected.source],
              Amount: money(selected.amount),
              Method: methods[selected.method],
              Date: date.format(new Date(selected.movementAt)),
              "Payment reference": selected.paymentReference,
              "Receiving account": accountLabel(selected),
              Status: selected.status === "VOIDED" ? "Voided" : "Active",
              "Included in totals": selected.includedInTotals ? "Yes" : "No",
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
