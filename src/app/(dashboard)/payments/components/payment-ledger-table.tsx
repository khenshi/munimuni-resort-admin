"use client";
import { FinancialReportAction } from "./financial-report-actions";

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
import {
  getPaymentEvidence,
  getRefundEvidence,
} from "@/lib/payments/payment-ledger-api";
import { listRevenueTransactions } from "@/lib/revenue/revenue-api";
import type {
  RevenueTransaction,
  RevenueSourceFilter,
  RevenueTransactionsResponse,
} from "@/lib/revenue/types";
import type { PaymentMethod } from "@/lib/payments/types";
import {
  TransactionReportFilters,
  initialTransactionFilters,
} from "./transaction-report-filters";
import { SkeletonBlock } from "./report-skeleton";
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

export function PaymentLedgerView({
  reservationId,
}: { reservationId?: string | null } = {}) {
  const { user } = useAuth();
  const canCreate = hasPermission(user, permissions.paymentsCreate);
  const canReadReservationHistory = hasPermission(
    user,
    permissions.paymentsRead,
  );
  const canReadPaymentEvidence = canReadReservationHistory;
  const [filters, setFilters] = useState(initialTransactionFilters);
  const [pageSearch, setPageSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [result, setResult] = useState<RevenueTransactionsResponse | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<RevenueTransaction | null>(null);
  const [evidence, setEvidence] = useState<{
    url: string;
    expiresAt: string;
  } | null>(null);
  const [evidenceLoading, setEvidenceLoading] = useState(false);
  const [evidenceError, setEvidenceError] = useState<string | null>(null);
  const [reservation, setReservation] = useState<{ id?: string } | null>(null);
  const [reservationBusy, setReservationBusy] = useState(false);
  useEffect(() => {
    if (reservationId && canReadReservationHistory)
      setReservation({ id: reservationId });
    else if (reservationId === null) setReservation(null);
  }, [reservationId, canReadReservationHistory]);
  useEffect(() => {
    setEvidence(null);
    setEvidenceError(null);
    if (
      !selected ||
      selected.method === "CASH" ||
      !selected.hasEvidence ||
      !canReadPaymentEvidence
    ) {
      setEvidenceLoading(false);
      return;
    }
    let cancelled = false;
    setEvidenceLoading(true);
    void (
      selected.direction === "OUT"
        ? getRefundEvidence(selected.id)
        : getPaymentEvidence(selected.paymentId)
    )
      .then((value) => {
        if (!cancelled) setEvidence(value);
      })
      .catch((caught: unknown) => {
        if (!cancelled)
          setEvidenceError(
            caught instanceof ApiRequestError
              ? caught.status === 403
                ? "You do not have permission to view this evidence."
                : caught.status === 404
                  ? "No evidence image is available for this transaction."
                  : caught.message
              : "Evidence could not be loaded. Try again.",
          );
      })
      .finally(() => {
        if (!cancelled) setEvidenceLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canReadPaymentEvidence, selected]);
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
        <FinancialReportAction>
          <Button
            variant="primary"
            disabled={reservationBusy}
            onClick={() => {
              setReservation(null);
              void load();
            }}
          >
            Back to ledger
          </Button>
        </FinancialReportAction>
        <ReservationPaymentLedgerView
          reservationId={reservation.id}
          onBusyChange={setReservationBusy}
          onUpdated={load}
        />
      </div>
    );

  return (
    <div className="space-y-4">
      <TransactionReportFilters
        filters={filters}
        loading={loading}
        pageSearch={pageSearch}
        onPageSearchChange={setPageSearch}
        onApply={(values) => {
          setLoading(true);
          setError(null);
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
      {canCreate && (
        <FinancialReportAction>
          <Button onClick={() => setReservation({})}>Record payment</Button>
        </FinancialReportAction>
      )}
      <Card>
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
            {loading ? (
              Array.from({ length: 5 }, (_, index) => (
                <TableRow key={index}>
                  <TableCell colSpan={7}>
                    {index === 0 && (
                      <span role="status" className="sr-only">
                        Loading transactions…
                      </span>
                    )}
                    <div
                      aria-hidden="true"
                      className="grid grid-cols-7 gap-6 py-2"
                    >
                      {Array.from({ length: 7 }, (_, column) => (
                        <SkeletonBlock key={column} className="h-5 w-full" />
                      ))}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : error || !visibleTransactions.length ? (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-muted-foreground">
                  {error
                    ? "Transactions are unavailable."
                    : term
                      ? "No transactions on this page match your search."
                      : "No transactions match these filters."}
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
                  <TableCell
                    numeric
                    className={`font-semibold tabular-nums ${entry.status === "VOIDED" || !entry.includedInTotals ? "text-muted-foreground" : entry.direction === "OUT" ? "text-warning" : "text-foreground"}`}
                  >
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
          {selected.method !== "CASH" && (
            <section className="mt-6 border-t border-border-soft pt-5">
              <div>
                <h3 className="text-sm font-semibold">Payment evidence</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Non-cash reference and private payment or refund evidence.
                </p>
              </div>
              <dl className="mt-4 grid gap-x-4 gap-y-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">
                    External reference
                  </dt>
                  <dd className="mt-1 text-sm wrap-anywhere">
                    {selected.externalReference ?? "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Evidence</dt>
                  <dd className="mt-1 text-sm">
                    {!canReadPaymentEvidence
                      ? "Requires payment-read permission"
                      : selected.hasEvidence
                        ? evidenceLoading
                          ? "Loading private image…"
                          : evidenceError
                            ? "Unavailable"
                            : evidence
                              ? "Available"
                              : "Unavailable"
                        : "No image attached"}
                  </dd>
                </div>
              </dl>
              {evidenceError && (
                <p
                  role="alert"
                  className="mt-3 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
                >
                  {evidenceError}
                </p>
              )}
              {evidence && (
                <>
                  <object
                    data={evidence.url}
                    aria-label={`${selected.direction === "OUT" ? "Refund" : "Payment"} evidence`}
                    className="mt-3 h-80 w-full rounded-lg border border-border bg-background object-contain"
                  >
                    <a
                      href={evidence.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline"
                    >
                      Open evidence in a new tab
                    </a>
                  </object>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Access expires {date.format(new Date(evidence.expiresAt))}.
                  </p>
                </>
              )}
            </section>
          )}
        </Dialog>
      )}
    </div>
  );
}
