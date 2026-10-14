"use client";
import { ReceivingAccountHistory } from "./payment-account-choice";

import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import {
  ActionPill,
  ActionButton,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TablePagination,
  DEFAULT_PAGE_SIZE,
  StatusBadge,
  TruncatedText,
  Button,
  Card,
  Dialog,
  Field,
  Input,
} from "@/components/ui";
import {
  ApiRequestError,
  getIdempotencyAttempt,
  type IdempotencyAttempt,
} from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  getPaymentHistory,
  recordPayment,
  recordRefund,
  voidPayment,
  voidRefund,
} from "@/lib/payments/payment-ledger-api";
import type {
  LedgerPayment,
  PaymentLedger,
  PaymentMethod,
  PaymentRefund,
  RefundSettlement,
} from "@/lib/payments/types";
import {
  getReservation,
  listReservations,
} from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";

type Action =
  | { type: "payment" }
  | { type: "refund"; payment: LedgerPayment }
  | { type: "void-payment"; payment: LedgerPayment }
  | { type: "void-refund"; refund: PaymentRefund };
const methods: PaymentMethod[] = [
  "CASH",
  "BANK_TRANSFER",
  "E_WALLET",
  "CARD",
  "OTHER",
];
const methodLabels: Record<PaymentMethod, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  E_WALLET: "E-wallet",
  CARD: "External card terminal",
  OTHER: "Other",
};
function money(value: string) {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}
function dateTime(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}
function localNow() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}
function message(error: unknown) {
  if (!(error instanceof ApiRequestError))
    return "The request could not be completed. Please try again.";
  if (error.status === 403)
    return "You do not have permission to perform this action.";
  if (error.status === 404)
    return "The reservation or financial record no longer exists.";
  if (error.status === 409)
    return "Payment history changed. Review the current balance and try again.";
  return error.message;
}
function followUp(reservation: StaffReservation | null) {
  if (
    !reservation ||
    reservation.status !== "PENDING" ||
    !reservation.deposit.satisfied
  )
    return null;
  if (reservation.package.type === "DAY_TOUR")
    return "The deposit is satisfied but the reservation remains pending; staff follow-up is required.";
  const required = reservation.package.accommodationRequirements.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  return reservation.unitAssignments.length < required
    ? "The deposit is satisfied, but physical-unit assignment still requires follow-up. Do not request another payment."
    : "The deposit is satisfied but the reservation remains pending; review its confirmation state.";
}

export function ReservationPaymentLedgerView({
  reservationId,
  onUpdated,
}: {
  reservationId?: string;
  onUpdated?: () => Promise<void>;
}) {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const canCreate = hasPermission(user, permissions.paymentsCreate);
  const canRefund = hasPermission(user, permissions.paymentsRefund);
  const canVoid = hasPermission(user, permissions.paymentsVoid);
  const canSearchReservations = hasPermission(
    user,
    permissions.reservationsRead,
  );
  const [reference, setReference] = useState("");
  const [ledger, setLedger] = useState<PaymentLedger | null>(null);
  const [reservation, setReservation] = useState<StaffReservation | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [loading, setLoading] = useState(Boolean(reservationId));
  const [error, setError] = useState<string | null>(null);

  async function loadLedger(reservationId: string) {
    const [history, current] = await Promise.all([
      getPaymentHistory(reservationId),
      canSearchReservations
        ? getReservation(reservationId)
        : Promise.resolve(null),
    ]);
    setLedger(history);
    setReservation(current);
  }
  useEffect(() => {
    if (!reservationId) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    void Promise.all([
      getPaymentHistory(reservationId),
      canSearchReservations
        ? getReservation(reservationId)
        : Promise.resolve(null),
    ])
      .then(([history, current]) => {
        if (!cancelled) {
          setLedger(history);
          setReservation(current);
        }
      })
      .catch((caught) => {
        if (!cancelled) setError(message(caught));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reservationId, canSearchReservations]);
  async function find(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setLedger(null);
    setReservation(null);
    try {
      if (canSearchReservations) {
        const sought = reference.trim().toUpperCase();
        const result = await listReservations({
          search: sought,
          page: 1,
          limit: 20,
        });
        const match = result.data.find(
          (item) => item.bookingReference === sought,
        );
        if (!match)
          throw new ApiRequestError({
            status: 404,
            message: "Reservation not found.",
          });
        await loadLedger(match.id);
      } else {
        await loadLedger(reference.trim());
      }
    } catch (caught) {
      setError(message(caught));
    } finally {
      setLoading(false);
    }
  }
  async function refreshAfterMutation() {
    if (ledger) await loadLedger(ledger.reservation.id);
    await onUpdated?.();
  }

  return (
    <div>
      {!reservationId && (
        <Card className="mb-4">
          <form onSubmit={find} className="flex flex-col gap-3 sm:flex-row">
            <Input
              autoFocus={searchParams.get("action") === "record"}
              value={reference}
              onChange={(event) => setReference(event.target.value)}
              placeholder={
                canSearchReservations
                  ? "MUNI-A1B2C3D4E5F60708"
                  : "Reservation UUID"
              }
              aria-label={
                canSearchReservations ? "Booking reference" : "Reservation ID"
              }
              required
            />
            <Button type="submit" variant="primary" disabled={loading}>
              {loading ? "Loading…" : "Load payments"}
            </Button>
          </form>
        </Card>
      )}
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {loading ? (
        <Card>
          <p role="status" className="py-10 text-sm text-muted-foreground">
            Loading reservation payments…
          </p>
        </Card>
      ) : !ledger ? (
        <Card>
          <p className="text-sm text-muted-foreground">
            Choose a reservation to record a payment.
          </p>
        </Card>
      ) : (
        <>
          {followUp(reservation) && (
            <p
              role="status"
              className="mb-4 rounded-lg border border-destructive/25 bg-destructive-soft px-4 py-3 text-sm font-medium text-destructive"
            >
              {followUp(reservation)}
            </p>
          )}
          <Card
            className="mb-4"
            title={`${ledger.reservation.bookingReference} payment summary`}
            action={
              canCreate &&
              reservation &&
              ["PENDING", "CONFIRMED"].includes(reservation.status) ? (
                <Button
                  size="sm"
                  onClick={() => setAction({ type: "payment" })}
                >
                  Record payment
                </Button>
              ) : undefined
            }
          >
            <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <Metric
                label="Total"
                value={money(ledger.reservation.totalAmount)}
              />
              <Metric
                label="Net paid"
                value={money(ledger.paymentSummary.netPaidAmount)}
              />
              <Metric
                label="Refunded"
                value={money(ledger.paymentSummary.refundedAmount)}
              />
              <Metric
                label="Balance due"
                value={money(ledger.paymentSummary.balanceDue)}
              />
            </dl>
          </Card>
          {(ledger.refundSettlements.length > 0 ||
            ledger.financialAdjustmentsTotal !== "0.00") && (
            <Card className="mb-4" title="Refund obligations and adjustments">
              {ledger.refundSettlements.length > 0 && (
                <div className="space-y-3">
                  {ledger.refundSettlements.map((settlement) => (
                    <RefundSettlementSummary
                      key={settlement.id}
                      settlement={settlement}
                    />
                  ))}
                </div>
              )}
              {ledger.financialAdjustmentsTotal !== "0.00" && (
                <p
                  className={`${ledger.refundSettlements.length ? "mt-4 border-t border-border-soft pt-4" : ""} text-sm`}
                >
                  Financial adjustments:{" "}
                  {money(ledger.financialAdjustmentsTotal)}
                </p>
              )}
            </Card>
          )}
          <Card title="Transaction history">
            <ReservationTransactionsTable
              payments={ledger.payments}
              canRefund={canRefund}
              canVoid={canVoid}
              onAction={setAction}
            />
          </Card>
        </>
      )}
      {action && ledger && (
        <LedgerActionDialog
          action={action}
          reservationId={ledger.reservation.id}
          onClose={() => setAction(null)}
          onReload={refreshAfterMutation}
          onSaved={async () => {
            setAction(null);
            await refreshAfterMutation();
          }}
        />
      )}
    </div>
  );
}

function ReservationTransactionsTable({
  payments,
  canRefund,
  canVoid,
  onAction,
}: {
  payments: LedgerPayment[];
  canRefund: boolean;
  canVoid: boolean;
  onAction: (action: Action) => void;
}) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(DEFAULT_PAGE_SIZE);
  const entries = payments
    .flatMap((payment) => [
      { kind: "Payment", record: payment, payment, date: payment.receivedAt },
      ...payment.refunds.map((refund) => ({
        kind: "Refund",
        record: refund,
        payment,
        date: refund.refundedAt,
      })),
    ])
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const currentPage = Math.min(
    page,
    Math.max(1, Math.ceil(entries.length / size)),
  );
  const rows = entries.slice((currentPage - 1) * size, currentPage * size);
  return (
    <>
      <Table
        label="Reservation transactions"
        columns={[
          { width: 190 },
          { width: 180 },
          { width: 140 },
          { width: 140 },
          { width: 110 },
          { width: 150, fixed: true },
        ]}
      >
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Transaction</TableHead>
            <TableHead>Method</TableHead>
            <TableHead numeric>Amount</TableHead>
            <TableHead>Status</TableHead>
            <TableHead sticky>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length ? (
            rows.map((entry) => {
              const refund =
                entry.kind === "Refund"
                  ? (entry.record as PaymentRefund)
                  : null;
              return (
                <TableRow key={entry.record.id}>
                  <TableCell>{dateTime(entry.date)}</TableCell>
                  <TableCell>
                    <span>{entry.kind}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      <TruncatedText>{entry.record.reference}</TruncatedText>
                    </span>
                    {refund && (refund.settlementId || refund.hasEvidence) && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {refund.settlementId && "Settlement linked"}
                        {refund.settlementId && refund.hasEvidence ? " · " : ""}
                        {refund.hasEvidence && "Evidence available"}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    {methodLabels[entry.record.method]}
                    {entry.kind === "Payment" && (
                      <ReceivingAccountHistory
                        snapshot={entry.payment.receivingAccountSnapshot}
                      />
                    )}
                  </TableCell>
                  <TableCell numeric>
                    {entry.kind === "Refund" ? "−" : ""}
                    {money(entry.record.amount)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      tone={entry.record.voidedAt ? "neutral" : "success"}
                    >
                      {entry.record.voidedAt ? "Voided" : "Recorded"}
                    </StatusBadge>
                    {entry.record.voidReason && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        <TruncatedText>{entry.record.voidReason}</TruncatedText>
                      </span>
                    )}
                  </TableCell>
                  <TableCell sticky>
                    <ActionPill>
                      {entry.kind === "Payment" &&
                        canRefund &&
                        !entry.record.voidedAt && (
                          <ActionButton
                            action="refund"
                            onClick={() =>
                              onAction({
                                type: "refund",
                                payment: entry.payment,
                              })
                            }
                          >
                            Refund
                          </ActionButton>
                        )}
                      {canVoid &&
                        !entry.record.voidedAt &&
                        (entry.kind === "Refund" ||
                          entry.payment.refunds.every(
                            (refund) => refund.voidedAt,
                          )) && (
                          <ActionButton
                            action="cancel"
                            onClick={() =>
                              onAction(
                                entry.kind === "Payment"
                                  ? {
                                      type: "void-payment",
                                      payment: entry.payment,
                                    }
                                  : {
                                      type: "void-refund",
                                      refund: entry.record as PaymentRefund,
                                    },
                              )
                            }
                          >
                            {entry.kind === "Payment"
                              ? "Void payment"
                              : "Void refund"}
                          </ActionButton>
                        )}
                    </ActionPill>
                  </TableCell>
                </TableRow>
              );
            })
          ) : (
            <TableRow>
              <TableCell colSpan={6} className="py-8 text-muted-foreground">
                No transactions for this reservation.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      <TablePagination
        page={currentPage}
        pageSize={size}
        total={entries.length}
        totalPages={Math.ceil(entries.length / size)}
        count={rows.length}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setSize(size);
          setPage(1);
        }}
      />
    </>
  );
}

function RefundSettlementSummary({
  settlement,
}: {
  settlement: RefundSettlement;
}) {
  return (
    <div className="rounded-lg border border-border-soft bg-background px-3 py-3 text-sm">
      <p className="font-semibold">Settlement obligation</p>
      <dl className="mt-2 grid gap-2 sm:grid-cols-4">
        <div>
          <dt className="text-xs text-muted-foreground">Agreed</dt>
          <dd className="font-medium">{money(settlement.agreedAmount)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Refunded</dt>
          <dd className="font-medium">{money(settlement.refundedAmount)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Remaining</dt>
          <dd className="font-medium">{money(settlement.remainingAmount)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Retained fee</dt>
          <dd className="font-medium">{money(settlement.retainedFee)}</dd>
        </div>
      </dl>
    </div>
  );
}

function LedgerActionDialog({
  action,
  reservationId,
  onClose,
  onReload,
  onSaved,
}: {
  action: Action;
  reservationId: string;
  onClose: () => void;
  onReload: () => Promise<void>;
  onSaved: () => Promise<void>;
}) {
  const monetary = action.type === "payment" || action.type === "refund";
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [externalReference, setExternalReference] = useState("");
  const [reason, setReason] = useState("");
  const [occurredAt, setOccurredAt] = useState(localNow());
  const [attempt, setAttempt] = useState<IdempotencyAttempt | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const title =
    action.type === "payment"
      ? "Record payment"
      : action.type === "refund"
        ? "Record refund"
        : action.type === "void-payment"
          ? "Void payment"
          : "Void refund";
  function changed() {
    setAttempt(null);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (action.type === "payment") {
        const input = {
          amount,
          method,
          externalReference: externalReference.trim() || null,
          note: reason.trim() || null,
          receivedAt: new Date(occurredAt).toISOString(),
        };
        const nextAttempt = getIdempotencyAttempt(
          attempt,
          JSON.stringify({ action: action.type, reservationId, ...input }),
        );
        setAttempt(nextAttempt);
        await recordPayment(reservationId, {
          ...input,
          idempotencyKey: nextAttempt.key,
        });
      } else if (action.type === "refund") {
        const input = {
          amount,
          method,
          externalReference: externalReference.trim() || null,
          reason: reason.trim(),
          refundedAt: new Date(occurredAt).toISOString(),
        };
        const nextAttempt = getIdempotencyAttempt(
          attempt,
          JSON.stringify({
            action: action.type,
            paymentId: action.payment.id,
            ...input,
          }),
        );
        setAttempt(nextAttempt);
        await recordRefund(action.payment.id, {
          ...input,
          idempotencyKey: nextAttempt.key,
        });
      } else if (action.type === "void-payment")
        await voidPayment(action.payment.id, reason.trim());
      else await voidRefund(action.refund.id, reason.trim());
      await onSaved();
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409)
        await onReload().catch(() => undefined);
      setError(message(caught));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {monetary && (
          <>
            <Field label="Amount" required>
              <Input
                value={amount}
                onChange={(event) => {
                  setAmount(event.target.value);
                  changed();
                }}
                inputMode="decimal"
                pattern="(?:0|[1-9]\d{0,9})\.\d{2}"
                placeholder="0.00"
                required
              />
            </Field>
            <Field label="Method" required>
              <select
                value={method}
                onChange={(event) => {
                  setMethod(event.target.value as PaymentMethod);
                  changed();
                }}
                className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-sm"
              >
                {methods.map((value) => (
                  <option key={value} value={value}>
                    {methodLabels[value]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="External reference">
              <Input
                value={externalReference}
                onChange={(event) => {
                  setExternalReference(event.target.value);
                  changed();
                }}
                maxLength={150}
              />
            </Field>
            <Field
              label={action.type === "refund" ? "Refunded at" : "Received at"}
              required
            >
              <Input
                type="datetime-local"
                value={occurredAt}
                onChange={(event) => {
                  setOccurredAt(event.target.value);
                  changed();
                }}
                required
              />
            </Field>
          </>
        )}
        <Field
          label={action.type === "payment" ? "Note" : "Reason"}
          required={action.type !== "payment"}
        >
          <textarea
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              changed();
            }}
            maxLength={500}
            required={action.type !== "payment"}
            rows={3}
            className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          />
        </Field>
        {method === "CARD" && monetary && (
          <p className="text-xs text-muted-foreground">
            Record only a payment processed by an external terminal. Never enter
            card numbers or CVVs.
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              busy ||
              (!amount && monetary) ||
              (action.type !== "payment" && !reason.trim())
            }
          >
            {busy ? "Saving…" : title}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-lg font-bold">{value}</dd>
    </div>
  );
}
