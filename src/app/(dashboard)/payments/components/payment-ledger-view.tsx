"use client";

import { useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import {
  Button,
  Card,
  Dialog,
  EmptyState,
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
    return `${error.message} Payment history was reloaded; review the current balance before retrying.`;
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

export function PaymentLedgerView() {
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadLedger(reservationId: string) {
    const [history, current] = await Promise.all([
      getPaymentHistory(reservationId),
      getReservation(reservationId),
    ]);
    setLedger(history);
    setReservation(current);
  }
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
  }

  return (
    <div>
      <p className="mb-5 text-sm text-muted-foreground">
        Load a reservation by{" "}
        {canSearchReservations ? "booking reference" : "reservation ID"} to
        review its verified ledger and balance.
      </p>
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
          <Button type="submit" variant="secondary" disabled={loading}>
            {loading ? "Loading…" : "Load payments"}
          </Button>
        </form>
      </Card>
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {!ledger ? (
        <Card>
          <EmptyState
            title="No reservation payment history loaded"
            description={`Enter an exact ${canSearchReservations ? "booking reference" : "reservation ID"} to view its server-backed balance and transactions.`}
          />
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
          <Card title="Transaction history">
            {ledger.payments.length === 0 ? (
              <EmptyState
                title="No verified payments"
                description="Approved proofs and externally recorded payments will appear here."
              />
            ) : (
              <div className="space-y-4">
                {ledger.payments.map((payment) => (
                  <article
                    key={payment.id}
                    className="rounded-lg border border-border p-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">
                          {payment.reference} · {money(payment.amount)}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {methodLabels[payment.method]} ·{" "}
                          {dateTime(payment.receivedAt)} ·{" "}
                          {payment.recordedBy.firstName}{" "}
                          {payment.recordedBy.lastName}
                        </p>
                        {payment.voidedAt && (
                          <p className="mt-2 text-xs font-medium text-destructive">
                            Voided: {payment.voidReason}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {canRefund && !payment.voidedAt && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() =>
                              setAction({ type: "refund", payment })
                            }
                          >
                            Refund
                          </Button>
                        )}
                        {canVoid &&
                          !payment.voidedAt &&
                          payment.refunds.every((item) => item.voidedAt) && (
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() =>
                                setAction({ type: "void-payment", payment })
                              }
                            >
                              Void payment
                            </Button>
                          )}
                      </div>
                    </div>
                    {payment.refunds.length > 0 && (
                      <div className="mt-3 border-t border-border-soft pt-3">
                        <p className="text-xs font-semibold text-muted-foreground">
                          Refunds
                        </p>
                        {payment.refunds.map((refund) => (
                          <div
                            key={refund.id}
                            className="mt-2 flex items-start justify-between gap-3 rounded-lg bg-background px-3 py-2 text-sm"
                          >
                            <span>
                              <b>{refund.reference}</b> · {money(refund.amount)}{" "}
                              · {refund.reason}
                              {refund.voidedAt && (
                                <span className="block text-xs text-destructive">
                                  Voided: {refund.voidReason}
                                </span>
                              )}
                            </span>
                            {canVoid && !refund.voidedAt && (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() =>
                                  setAction({ type: "void-refund", refund })
                                }
                              >
                                Void refund
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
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
