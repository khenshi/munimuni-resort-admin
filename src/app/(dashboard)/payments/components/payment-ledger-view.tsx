"use client";
import { FinancialReportAction } from "./financial-report-actions";
import {
  PayoutAccountHistory,
  ReceivingAccountHistory,
} from "./payment-account-choice";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { ReservationPaymentPicker } from "./reservation-payment-picker";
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
  bookingFileFingerprint,
  paymentProofError,
} from "@/lib/reservations/create-booking";
import { recordBookingChangePayment } from "@/lib/booking-changes/booking-changes-api";
import {
  getRefundEvidence,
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
import { listActiveStaffPaymentAccounts } from "@/lib/payment-accounts/payment-accounts-api";
import {
  formatMoneyInput,
  paymentRuleErrors,
  sanitizeMoneyInput,
  usesPaymentAccount,
} from "@/lib/payments/payment-rules";
import type { StaffPaymentAccount } from "@/lib/payment-accounts/types";

type Action =
  | { type: "payment" }
  | { type: "refund"; payment: LedgerPayment }
  | { type: "void-payment"; payment: LedgerPayment }
  | { type: "void-refund"; refund: PaymentRefund }
  | { type: "evidence"; refund: PaymentRefund };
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
function isMeaningfulSettlement(settlement: RefundSettlement) {
  return (
    settlement.agreedAmount !== "0.00" ||
    settlement.retainedFee !== "0.00" ||
    settlement.refundedAmount !== "0.00" ||
    settlement.remainingAmount !== "0.00"
  );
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
  if (error.status === 409 && /after checkout/i.test(error.detail))
    return "Refund payouts cannot be recorded after checkout. Existing records remain available for permitted void corrections.";
  if (
    error.status === 409 &&
    /(account|payment method|bank transfer|e-wallet)/i.test(error.message)
  )
    return error.message;
  if (error.status === 429)
    return "Too many payment requests. Please wait before trying again.";
  if (error.status === 503)
    return "Payment service is temporarily unavailable.";
  if (error.status === 409)
    return "Payment history changed. Review the current balance and try again.";
  return error.message;
}
type ReservationLedgerProps = {
  summaryTitle?: string;
  onBusyChange?: (busy: boolean) => void;
  reservationId?: string;
  bookingChangeId?: string;
  onUpdated?: () => Promise<void>;
};

export function ReservationPaymentLedgerView(props: ReservationLedgerProps) {
  const { user } = useAuth();
  const canBrowse = hasPermission(user, permissions.reservationsRead);
  const [selection, setSelection] = useState<{
    id: string;
    record: boolean;
  } | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const notifyBusy = props.onBusyChange;
  const handleBusy = useCallback(
    (value: boolean) => {
      setBusy(value);
      notifyBusy?.(value);
    },
    [notifyBusy],
  );

  if (props.reservationId || !canBrowse)
    return <ReservationLedgerDetail {...props} />;
  return (
    <div className="space-y-4">
      <div hidden={selection !== null}>
        <ReservationPaymentPicker
          refreshVersion={refreshVersion}
          onSelect={(id, record) => setSelection({ id, record })}
        />
      </div>
      {selection && (
        <>
          <FinancialReportAction>
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setSelection(null);
                setRefreshVersion((value) => value + 1);
              }}
            >
              ← Back to reservations
            </Button>
          </FinancialReportAction>
          <ReservationLedgerDetail
            key={selection.id}
            {...props}
            reservationId={selection.id}
            initialRecord={selection.record}
            onBusyChange={handleBusy}
            onUpdated={async () => {
              setRefreshVersion((value) => value + 1);
              await props.onUpdated?.();
            }}
          />
        </>
      )}
    </div>
  );
}

function ReservationLedgerDetail({
  reservationId,
  bookingChangeId,
  onUpdated,
  onBusyChange,
  summaryTitle,
  initialRecord = false,
}: ReservationLedgerProps & { initialRecord?: boolean }) {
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
  const visibleSettlements =
    ledger?.refundSettlements.filter(isMeaningfulSettlement) ?? [];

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
          if (
            initialRecord &&
            canCreate &&
            history.paymentSummary.balanceDue !== "0.00" &&
            current &&
            (current.status === "CONFIRMED" || current.status === "CHECKED_IN")
          ) {
            setAction({ type: "payment" });
          }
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
  }, [reservationId, canSearchReservations, initialRecord, canCreate]);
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
  async function reloadLedger() {
    const id = ledger?.reservation.id ?? reservationId;
    if (!id) return;
    setLoading(true);
    setError(null);
    try {
      await loadLedger(id);
    } catch (caught) {
      setError(message(caught));
    } finally {
      setLoading(false);
    }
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
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          {(ledger || reservationId) && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void reloadLedger()}
            >
              Reload
            </Button>
          )}
        </div>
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
          {reservation?.status === "CHECKED_OUT" && (
            <p
              role="status"
              className="mb-4 rounded-lg border border-warning-border bg-warning-soft px-4 py-3 text-sm text-warning"
            >
              Refund payouts are closed after checkout. Existing payment and
              refund records remain available for permitted corrections.
            </p>
          )}
          <Card
            className="mb-4"
            title={
              summaryTitle ??
              `${ledger.reservation.bookingReference} payment summary`
            }
            action={
              canCreate &&
              ledger.paymentSummary.balanceDue !== "0.00" &&
              reservation &&
              (reservation.status === "CONFIRMED" ||
                reservation.status === "CHECKED_IN") ? (
                <Button
                  size="sm"
                  onClick={() => setAction({ type: "payment" })}
                >
                  Record payment
                </Button>
              ) : undefined
            }
          >
            <dl
              className={`grid grid-cols-2 gap-4 text-sm ${ledger.reservation.additionalChargesTotal && ledger.reservation.additionalChargesTotal !== "0.00" ? "lg:grid-cols-5" : "lg:grid-cols-4"}`}
            >
              <Metric
                label="Booking total"
                value={money(ledger.reservation.totalAmount)}
              />
              {ledger.reservation.additionalChargesTotal &&
                ledger.reservation.additionalChargesTotal !== "0.00" && (
                  <Metric
                    label="Additional charges"
                    value={money(ledger.reservation.additionalChargesTotal)}
                  />
                )}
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
          {(visibleSettlements.length > 0 ||
            ledger.financialAdjustmentsTotal !== "0.00") && (
            <Card className="mb-4" title="Refund obligations and adjustments">
              {visibleSettlements.length > 0 && (
                <div className="space-y-3">
                  {visibleSettlements.map((settlement) => (
                    <RefundSettlementSummary
                      key={settlement.id}
                      settlement={settlement}
                    />
                  ))}
                </div>
              )}
              {ledger.financialAdjustmentsTotal !== "0.00" && (
                <p
                  className={`${visibleSettlements.length ? "mt-4 border-t border-border-soft pt-4" : ""} text-sm`}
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
              canRefund={canRefund && reservation?.status !== "CHECKED_OUT"}
              canVoid={canVoid}
              hasOutstandingSettlement={visibleSettlements.some(
                (settlement) => settlement.remainingAmount !== "0.00",
              )}
              canReadEvidence={hasPermission(user, permissions.paymentsRead)}
              onAction={setAction}
            />
          </Card>
        </>
      )}
      {action && ledger && (
        <LedgerActionDialog
          action={action}
          onBusyChange={onBusyChange}
          reservationId={ledger.reservation.id}
          bookingChangeId={bookingChangeId}
          settlements={visibleSettlements}
          onClose={() => setAction(null)}
          onReload={refreshAfterMutation}
          onSaved={async () => {
            try {
              await refreshAfterMutation();
              setAction(null);
            } catch (caught) {
              setAction(null);
              setError(
                `The financial change was saved, but payment history could not be refreshed. ${message(caught)}`,
              );
            }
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
  hasOutstandingSettlement,
  canReadEvidence,
  onAction,
}: {
  payments: LedgerPayment[];
  canRefund: boolean;
  canVoid: boolean;
  hasOutstandingSettlement: boolean;
  canReadEvidence: boolean;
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
                    {entry.kind === "Refund" && refund && (
                      <PayoutAccountHistory
                        snapshot={refund.payoutAccountSnapshot}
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
                          (!hasOutstandingSettlement &&
                            entry.payment.refunds.every(
                              (refund) => refund.voidedAt,
                            ))) && (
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
                      {entry.kind === "Refund" &&
                        canReadEvidence &&
                        refund?.hasEvidence && (
                          <ActionButton
                            action="view"
                            onClick={() =>
                              onAction({
                                type: "evidence",
                                refund: entry.record as PaymentRefund,
                              })
                            }
                          >
                            View evidence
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

export function RefundActionDialog({
  reservationId,
  payment,
  settlements,
  fixedSettlementId,
  initialAmount,
  onClose,
  onReload,
  onSaved,
}: {
  reservationId: string;
  payment: LedgerPayment;
  settlements: RefundSettlement[];
  fixedSettlementId: string;
  initialAmount: string;
  onClose: () => void;
  onReload: () => Promise<void>;
  onSaved: () => Promise<void>;
}) {
  return (
    <LedgerActionDialog
      action={{ type: "refund", payment }}
      reservationId={reservationId}
      settlements={settlements}
      fixedSettlementId={fixedSettlementId}
      initialAmount={initialAmount}
      onClose={onClose}
      onReload={onReload}
      onSaved={onSaved}
    />
  );
}

export function LedgerActionDialog({
  action,
  reservationId,
  bookingChangeId,
  settlements,
  fixedSettlementId,
  initialAmount,
  onClose,
  onReload,
  onSaved,
  context,
  onBusyChange,
}: {
  context?: ReactNode;
  onBusyChange?: (busy: boolean) => void;
  action: Action;
  reservationId: string;
  bookingChangeId?: string;
  settlements: RefundSettlement[];
  fixedSettlementId?: string;
  initialAmount?: string;
  onClose: () => void;
  onReload: () => Promise<void>;
  onSaved: () => Promise<void>;
}) {
  const monetary = action.type === "payment" || action.type === "refund";
  const outstandingSettlements = settlements.filter(
    (settlement) => settlement.remainingAmount !== "0.00",
  );
  const [amount, setAmount] = useState(initialAmount ?? "");
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [paymentAccounts, setPaymentAccounts] = useState<StaffPaymentAccount[]>(
    [],
  );
  const [paymentAccountId, setPaymentAccountId] = useState("");
  const [paymentAccountsError, setPaymentAccountsError] = useState<
    string | null
  >(null);
  const [externalReference, setExternalReference] = useState("");
  const [settlementId, setSettlementId] = useState(fixedSettlementId ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [occurredAt, setOccurredAt] = useState(localNow());
  const [attempt, setAttempt] = useState<IdempotencyAttempt | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [evidence, setEvidence] = useState<{
    url: string;
    expiresAt: string;
  } | null>(null);
  const [evidenceLoading, setEvidenceLoading] = useState(
    action.type === "evidence",
  );
  const matchingPaymentAccounts = paymentAccounts.filter(
    (account) => account.isActive && account.method === method,
  );
  useEffect(() => {
    if (!monetary) return;
    let alive = true;
    void listActiveStaffPaymentAccounts()
      .then((accounts) => {
        if (!alive) return;
        setPaymentAccounts(accounts);
        setPaymentAccountsError(null);
      })
      .catch((caught: unknown) => {
        if (!alive) return;
        setPaymentAccounts([]);
        setPaymentAccountsError(
          caught instanceof ApiRequestError
            ? caught.message
            : "Payment accounts could not be loaded. Try again.",
        );
      });
    return () => {
      alive = false;
    };
  }, [monetary]);
  function changeMethod(next: PaymentMethod) {
    setMethod(next);
    setPaymentAccountId("");
    changed();
    if (next === "CASH") setExternalReference("");
  }
  const title =
    action.type === "payment"
      ? "Record payment"
      : action.type === "refund"
        ? "Record refund"
        : action.type === "void-payment"
          ? "Void payment"
          : action.type === "void-refund"
            ? "Void refund"
            : "Refund evidence";
  useEffect(() => {
    if (action.type !== "evidence") return;
    let alive = true;
    void getRefundEvidence(action.refund.id)
      .then((result) => {
        if (alive) setEvidence(result);
      })
      .catch((caught) => {
        if (alive) setError(message(caught));
      })
      .finally(() => {
        if (alive) setEvidenceLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [action]);
  function changed() {
    setAttempt(null);
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (action.type === "evidence") return;
    if (fileError) return;
    if (
      action.type === "refund" &&
      fixedSettlementId &&
      !outstandingSettlements.some(
        (settlement) => settlement.id === fixedSettlementId,
      )
    ) {
      setError(
        "This refund obligation is no longer outstanding. Refresh the payment history before trying again.",
      );
      return;
    }
    if (
      action.type === "refund" &&
      outstandingSettlements.length > 0 &&
      !settlementId
    ) {
      setError("Select the settlement obligation this payout fulfills.");
      return;
    }
    if (monetary) {
      const validation = paymentRuleErrors({
        method,
        paymentAccountId,
        externalReference,
      });
      if (Object.keys(validation).length) {
        setError(Object.values(validation)[0]);
        return;
      }
    }
    const normalizedAmount = formatMoneyInput(amount);
    if (monetary && (!normalizedAmount || normalizedAmount === "0.00")) {
      setError("Enter a payment amount greater than zero.");
      return;
    }
    setBusy(true);
    onBusyChange?.(true);
    setError(null);
    try {
      if (action.type === "payment") {
        const input = {
          amount: normalizedAmount,
          method,
          ...(usesPaymentAccount(method) && { paymentAccountId }),
          ...(method !== "CASH" && {
            externalReference: externalReference.trim(),
          }),
          note: reason.trim() || null,
          receivedAt: new Date(occurredAt).toISOString(),
        };
        const nextAttempt = getIdempotencyAttempt(
          attempt,
          JSON.stringify({
            action: action.type,
            reservationId,
            bookingChangeId,
            ...input,
          }),
        );
        setAttempt(nextAttempt);
        const paymentInput = {
          ...input,
          idempotencyKey: nextAttempt.key,
        };
        if (bookingChangeId)
          await recordBookingChangePayment(bookingChangeId, paymentInput);
        else await recordPayment(reservationId, paymentInput);
      } else if (action.type === "refund") {
        const input = {
          amount: normalizedAmount,
          method,
          ...(usesPaymentAccount(method) && { paymentAccountId }),
          ...(method !== "CASH" && {
            externalReference: externalReference.trim(),
          }),
          reason: reason.trim(),
          refundedAt: new Date(occurredAt).toISOString(),
          ...(settlementId && { settlementId }),
        };
        const evidenceFingerprint = await bookingFileFingerprint(file);
        const nextAttempt = getIdempotencyAttempt(
          attempt,
          JSON.stringify({
            action: action.type,
            paymentId: action.payment.id,
            ...input,
            file: evidenceFingerprint,
          }),
        );
        setAttempt(nextAttempt);
        await recordRefund(action.payment.id, {
          ...input,
          idempotencyKey: nextAttempt.key,
          ...(file && { file }),
        });
      } else if (action.type === "void-payment")
        await voidPayment(action.payment.id, reason.trim());
      else await voidRefund(action.refund.id, reason.trim());
      if (action.type === "refund")
        window.dispatchEvent(new Event("payment-reviews-changed"));
      await onSaved();
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409)
        await onReload().catch(() => undefined);
      setError(message(caught));
    } finally {
      setBusy(false);
      onBusyChange?.(false);
    }
  }
  return (
    <Dialog
      title={title}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <form onSubmit={submit} className="space-y-4">
        {context && <div>{context}</div>}
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {action.type === "refund" && (
          <div className="rounded-lg border border-border-soft bg-background px-3 py-2.5">
            <p className="text-xs font-semibold text-muted-foreground">
              Refund source
            </p>
            <p className="mt-1 text-sm font-medium">
              {action.payment.reference} · {money(action.payment.amount)}
            </p>
          </div>
        )}
        {action.type === "evidence" ? (
          <div className="space-y-3">
            {evidenceLoading ? (
              <p role="status" className="text-sm text-muted-foreground">
                Loading private evidence link…
              </p>
            ) : evidence ? (
              <>
                <p className="text-sm text-muted-foreground">
                  This private link expires at {dateTime(evidence.expiresAt)}.
                </p>
                <a
                  href={evidence.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-[9px] border border-primary px-4 py-2 text-sm font-semibold text-primary"
                >
                  Open refund evidence
                </a>
              </>
            ) : null}
          </div>
        ) : (
          <>
            {monetary && (
              <>
                <Field label="Amount" required>
                  <Input
                    value={amount}
                    onChange={(event) => {
                      setAmount(sanitizeMoneyInput(event.target.value));
                      changed();
                    }}
                    onBlur={(event) =>
                      setAmount(formatMoneyInput(event.target.value))
                    }
                    inputMode="decimal"
                    pattern="(?:0|[1-9]\d{0,9})\.\d{2}"
                    placeholder="0.00"
                    required
                  />
                </Field>
                <Field label="Method" required>
                  <select
                    value={method}
                    onChange={(event) =>
                      changeMethod(event.target.value as PaymentMethod)
                    }
                    className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-sm"
                  >
                    {methods.map((value) => (
                      <option key={value} value={value}>
                        {methodLabels[value]}
                      </option>
                    ))}
                  </select>
                </Field>
                {usesPaymentAccount(method) && (
                  <Field
                    label={
                      action.type === "refund"
                        ? "Payout account"
                        : "Receiving account"
                    }
                    required
                  >
                    <select
                      value={paymentAccountId}
                      onChange={(event) => {
                        setPaymentAccountId(event.target.value);
                        changed();
                      }}
                      required
                      className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-sm"
                    >
                      <option value="">
                        {paymentAccountsError
                          ? "Accounts unavailable"
                          : "Choose an account"}
                      </option>
                      {matchingPaymentAccounts.map((account) => (
                        <option key={account.id} value={account.id}>
                          {account.institution} · {account.accountName} ·{" "}
                          {account.accountNumber}
                        </option>
                      ))}
                    </select>
                    {paymentAccountsError && (
                      <span className="mt-1 block text-xs text-destructive">
                        {paymentAccountsError}
                      </span>
                    )}
                  </Field>
                )}
                <Field label="External reference" required={method !== "CASH"}>
                  <Input
                    value={externalReference}
                    onChange={(event) => {
                      setExternalReference(event.target.value);
                      changed();
                    }}
                    maxLength={150}
                    required={method !== "CASH"}
                  />
                </Field>
                {action.type === "refund" &&
                  (fixedSettlementId || outstandingSettlements.length > 0) && (
                    <Field label="Refund settlement" required>
                      {fixedSettlementId ? (
                        <div className="rounded-[9px] border border-border bg-background px-3 py-2.25 text-sm">
                          {outstandingSettlements.find(
                            (settlement) => settlement.id === fixedSettlementId,
                          ) ? (
                            <>
                              <p className="font-medium">
                                Remaining {money(initialAmount ?? "0.00")}
                              </p>
                              <p className="mt-1 text-xs text-muted-foreground">
                                Linked to this refund obligation
                              </p>
                            </>
                          ) : (
                            <p className="text-warning">
                              This obligation is no longer outstanding.
                            </p>
                          )}
                        </div>
                      ) : (
                        <select
                          value={settlementId}
                          onChange={(event) => {
                            setSettlementId(event.target.value);
                            changed();
                          }}
                          required
                          className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-sm"
                        >
                          <option value="">Select settlement obligation</option>
                          {outstandingSettlements.map((settlement) => (
                            <option key={settlement.id} value={settlement.id}>
                              Remaining {money(settlement.remainingAmount)}
                            </option>
                          ))}
                        </select>
                      )}
                    </Field>
                  )}
                {action.type === "refund" && (
                  <Field label="Refund evidence">
                    <Input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(event) => {
                        const selected = event.target.files?.[0] ?? null;
                        const nextError = paymentProofError(selected);
                        setFileError(nextError);
                        setFile(nextError ? null : selected);
                        changed();
                      }}
                    />
                    {fileError && (
                      <p className="mt-1.5 text-xs text-destructive">
                        {fileError}
                      </p>
                    )}
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      Optional JPEG, PNG, or WebP proof up to 5 MB. It remains
                      private and is linked to this payout.
                    </p>
                  </Field>
                )}
                <Field
                  label={
                    action.type === "refund" ? "Refunded at" : "Received at"
                  }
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
                Record only a payment processed by an external terminal. Never
                enter card numbers or CVVs.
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
                  (action.type !== "payment" && !reason.trim()) ||
                  (action.type === "refund" &&
                    outstandingSettlements.length > 0 &&
                    !settlementId) ||
                  (action.type === "refund" &&
                    fixedSettlementId !== undefined &&
                    !outstandingSettlements.some(
                      (settlement) => settlement.id === fixedSettlementId,
                    )) ||
                  !!fileError ||
                  (monetary &&
                    method !== "CASH" &&
                    !externalReference.trim()) ||
                  (monetary && usesPaymentAccount(method) && !paymentAccountId)
                }
              >
                {busy ? "Saving…" : title}
              </Button>
            </div>
          </>
        )}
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
