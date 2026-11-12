"use client";
import {
  ActionPill,
  ActionButton,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  TruncatedText,
  TablePagination,
  DEFAULT_PAGE_SIZE,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  PageHeader,
  StatusBadge,
  statusTone,
} from "@/components/ui";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";

import { ApiRequestError } from "@/lib/api";
import {
  PaymentAccountChoice,
  ReceivingAccountHistory,
  usePaymentAccountChoice,
} from "./payment-account-choice";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  approvePaymentSubmission,
  getPaymentSubmission,
  listPaymentSubmissions,
  rejectPaymentSubmission,
} from "@/lib/payments/payment-submissions-api";
import { getBookingChangeRequest } from "@/lib/booking-changes/booking-changes-api";
import type {
  PaymentSubmissionStatus,
  StaffPaymentSubmission,
} from "@/lib/payments/types";
import type { StaffBookingChange } from "@/lib/booking-changes/types";
import { getReservation } from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";
import { RefundReviewView } from "./refund-review-view";
import { BookingPaymentReviewView } from "./booking-payment-review-view";
import { PaymentLedgerView } from "./payment-ledger-table";
import { ReservationPaymentLedgerView } from "./payment-ledger-view";
import {
  ReviewCount,
  usePaymentReviewCounts,
} from "@/components/layout/payment-review-counts";
import { RevenueOverview } from "./revenue-overview";

import {
  PaymentFilters,
  emptyPaymentFilters,
  paymentFilterQuery,
} from "./payment-filters";

const statusLabels: Record<PaymentSubmissionStatus, string> = {
  PENDING: "Pending review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  SUPERSEDED: "Superseded",
};
const methodLabels = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  E_WALLET: "E-wallet",
  CARD: "Card",
  OTHER: "Other",
} as const;
const purposeLabels = {
  RESERVATION_INITIAL: "Reservation initial payment",
  RESERVATION_BALANCE: "Reservation balance",
  RESERVATION_ADDITIONAL: "Reservation additional payment",
  EQUIPMENT_RENTAL: "Equipment rental",
} as const;

function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}
function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}
function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Payment submissions could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to review payment proofs.";
  if (error.status === 409)
    return `${error.message} The submission has been reloaded.`;
  if (error.status === 429)
    return "Too many requests. Please try again later.";
  if (error.status === 503)
    return "The payment service is temporarily unavailable.";
  return error.message;
}
export function PaymentsView() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const canRead = hasPermission(user, permissions.revenueRead);
  const requestedReservationId = searchParams.get("reservationId");
  const historyRequested =
    searchParams.get("view") === "ledger" ||
    searchParams.get("action") === "record";
  const [active, setActive] = useState("overview");
  const [historyVisited, setHistoryVisited] = useState(historyRequested);
  const [selectionMade, setSelectionMade] = useState(false);
  const current = !canRead
    ? "history"
    : !selectionMade && historyRequested
      ? "history"
      : active;
  const tabs = canRead
    ? [
        ["overview", "Overview"],
        ["sales", "Sales Summary"],
        ["history", "Transaction History"],
      ]
    : [["history", "Transaction History"]];
  return (
    <div>
      <PageHeader
        title="Financial Reports"
        description="Understand cash movement, completed sales, and recorded transactions."
      />
      <div
        role="group"
        aria-label="Financial report views"
        className="mb-5 flex w-fit max-w-full flex-wrap gap-1 rounded-[10px] border border-border bg-background p-1"
      >
        {tabs.map(([key, label]) => (
          <button
            type="button"
            key={key}
            aria-pressed={current === key}
            onClick={() => {
              setSelectionMade(true);
              setActive(key);
              if (key === "history") setHistoryVisited(true);
            }}
            className={`rounded-lg px-3.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${current === key ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="mb-4 text-sm text-muted-foreground">
        {current === "overview"
          ? "Review collections, refunds, and net collections. Use filters to compare financial activity for a selected period."
          : current === "sales"
            ? "Review recognized sales from completed services and retained cancellation fees. Use date filters to select the reporting period."
            : "Browse recorded payments and refunds. Use filters to narrow the history or open a transaction for details."}
      </p>
      {canRead && (
        <div hidden={current === "history"}>
          <RevenueOverview
            section={current === "sales" ? "sales" : "overview"}
          />
        </div>
      )}
      {(historyVisited || current === "history") && (
        <div hidden={current !== "history"}>
          {canRead ? (
            <PaymentLedgerView reservationId={requestedReservationId} />
          ) : (
            <ReservationPaymentLedgerView
              reservationId={requestedReservationId || undefined}
            />
          )}
        </div>
      )}
    </div>
  );
}

export function PaymentManagementView() {
  const searchParams = useSearchParams();
  const { user } = useAuth();
  const { booking, balance, refund } = usePaymentReviewCounts();
  const canReviewRefunds = hasPermission(
    user,
    permissions.reservationsReviewRequests,
  );
  const router = useRouter();
  const requested = searchParams.get("view");
  const requestedView =
    requested === "proofs" || requested === "refunds"
      ? requested
      : "booking-requests";
  const [active, setActive] = useState(requestedView);
  useEffect(() => {
    setActive(requestedView);
  }, [requestedView]);
  const notificationId = searchParams.get("notification");
  return (
    <div>
      <PageHeader
        title="Payment Review"
        description="Review new booking receipts, remaining balance receipts, and guest refund obligations."
      />
      <div
        role="group"
        aria-label="Payment review views"
        className="mb-5 flex w-fit flex-wrap gap-1 rounded-[10px] border border-border bg-background p-1"
      >
        {[
          {
            key: "booking-requests",
            label: "New booking review",
            count: booking,
            itemLabel: "new booking reviews awaiting review",
          },
          {
            key: "proofs",
            label: "Remaining balance review",
            count: balance,
            itemLabel: "remaining balance receipts awaiting review",
          },
          {
            key: "refunds",
            label: "Refund Review",
            count: canReviewRefunds ? refund : null,
            itemLabel: "outstanding refund obligations",
          },
        ].map(({ key, label, count, itemLabel }) => (
          <button
            key={key}
            type="button"
            aria-pressed={active === key}
            onClick={() => {
              setActive(key);
              router.push(`/payment-management?view=${key}`);
            }}
            className={`rounded-lg px-3.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active === key ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
          >
            {label}{" "}
            {count !== null && (
              <ReviewCount value={count} itemLabel={itemLabel} />
            )}
          </button>
        ))}
      </div>
      {active === "refunds" ? (
        <RefundReviewView />
      ) : active === "proofs" ? (
        <PaymentProofReviewView notificationId={notificationId} />
      ) : (
        <BookingPaymentReviewView notificationId={notificationId} />
      )}
    </div>
  );
}

function PaymentProofReviewView({
  notificationId,
}: {
  notificationId?: string | null;
}) {
  const { user } = useAuth();
  const canReview = hasPermission(user, permissions.paymentsReview);
  const [items, setItems] = useState<StaffPaymentSubmission[]>([]);
  const [filters, setFilters] = useState({
    ...emptyPaymentFilters,
    status: "PENDING",
  });
  const status = filters.status as PaymentSubmissionStatus | "ALL";
  const requestSequence = useRef(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selected, setSelected] = useState<StaffPaymentSubmission | null>(null);
  const [linkedChange, setLinkedChange] = useState<StaffBookingChange | null>(
    null,
  );
  const [outcome, setOutcome] = useState<StaffReservation | null>(null);
  const [loading, setLoading] = useState(canReview);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSubmissionDetails = useCallback(async (id: string) => {
    const submission = await getPaymentSubmission(id);
    setSelected(submission);
    if (submission.bookingChangeId) {
      setLinkedChange(
        await getBookingChangeRequest(submission.bookingChangeId),
      );
    } else {
      setLinkedChange(null);
    }
    return submission;
  }, []);

  const load = useCallback(async () => {
    if (!canReview) return;
    const request = ++requestSequence.current;
    setLoading(true);
    setError(null);
    try {
      const result = await listPaymentSubmissions({
        ...paymentFilterQuery(filters),
        status,
        page,
        limit: pageSize,
      });
      if (request !== requestSequence.current) return;
      setItems(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught) {
      if (request === requestSequence.current) setError(errorMessage(caught));
    } finally {
      if (request === requestSequence.current) setLoading(false);
    }
  }, [canReview, page, pageSize, status, filters]);
  useEffect(() => {
    const sequence = requestSequence;
    void load();
    return () => {
      sequence.current++;
    };
  }, [load]);

  useEffect(() => {
    if (!canReview || !notificationId) return;
    let active = true;
    setLoadingId(notificationId);
    setOutcome(null);
    void loadSubmissionDetails(notificationId)
      .then(() => undefined)
      .catch((caught) => {
        if (active) setError(errorMessage(caught));
      })
      .finally(() => {
        if (active) setLoadingId(null);
      });
    return () => {
      active = false;
    };
  }, [canReview, loadSubmissionDetails, notificationId]);

  async function openDetails(item: StaffPaymentSubmission) {
    setLoadingId(item.id);
    setError(null);
    setOutcome(null);
    try {
      await loadSubmissionDetails(item.id);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoadingId(null);
    }
  }
  async function afterReview(submission: StaffPaymentSubmission) {
    setSelected(submission);
    try {
      setOutcome(await getReservation(submission.reservation.id));
      if (submission.bookingChangeId) {
        setLinkedChange(
          await getBookingChangeRequest(submission.bookingChangeId),
        );
      } else {
        setLinkedChange(null);
      }
    } catch (caught) {
      setError(errorMessage(caught));
    }
    void load();
  }

  if (!canReview) return null;

  return (
    <div>
      <PaymentFilters
        initialStatus="PENDING"
        statuses={statusLabels}
        disabled={loading}
        onApply={(values) => {
          setPage(1);
          setFilters(values);
        }}
      />
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      <Card>
        {loading ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading payment submissions&hellip;
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title={`No ${status === "ALL" ? "matching" : statusLabels[status].toLowerCase()} submissions`}
            description="Payment submissions in this review state will appear here."
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Payment proofs"
                columns={[
                  { width: 190 },
                  { width: 210 },
                  { width: 250 },
                  { width: 140 },
                  { width: 130 },
                  { width: 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Reservation</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead numeric>Claim</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead sticky>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-muted-foreground">
                        {dateTime(item.submittedAt)}
                      </TableCell>
                      <TableCell className="font-semibold">
                        <span className="[overflow-wrap:anywhere]">
                          {item.reservation.bookingReference}
                        </span>
                        {item.bookingChangeId ? (
                          <p className="mt-1 text-xs font-medium text-primary">
                            Booking change payment
                          </p>
                        ) : null}
                      </TableCell>
                      <TableCell>
                        <p>
                          <TruncatedText>
                            {item.reservation.contactName}
                          </TruncatedText>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <TruncatedText>
                            {item.reservation.contactEmail ?? "No email"}
                          </TruncatedText>
                        </p>
                      </TableCell>
                      <TableCell numeric>
                        <p className="font-medium">{money(item.amount)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.method === null
                            ? "Unclassified"
                            : methodLabels[item.method]}
                        </p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={statusTone(item.status)}>
                          {statusLabels[item.status]}
                        </StatusBadge>
                      </TableCell>
                      <TableCell sticky>
                        <ActionPill>
                          <ActionButton
                            action="review"
                            size="sm"
                            loading={loadingId === item.id}
                            onClick={() => void openDetails(item)}
                          >
                            Review
                          </ActionButton>
                        </ActionPill>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
        {!loading && !error && (
          <TablePagination
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              setPage(1);
              setPageSize(size);
            }}
            page={page}
            totalPages={totalPages}
            total={total}
            count={items.length}
            disabled={loading}
            onPageChange={setPage}
          />
        )}
      </Card>
      {selected && (
        <ProofDialog
          submission={selected}
          outcome={outcome}
          onClose={() => {
            setSelected(null);
            setLinkedChange(null);
            setOutcome(null);
          }}
          linkedChange={linkedChange}
          onReload={async () => {
            await loadSubmissionDetails(selected.id);
          }}
          onReviewed={afterReview}
        />
      )}
    </div>
  );
}

export function ProofDialog({
  submission,
  outcome,
  linkedChange,
  onClose,
  onReload,
  onReviewed,
  embedded = false,
  onBusyChange,
}: {
  submission: StaffPaymentSubmission;
  outcome: StaffReservation | null;
  linkedChange: StaffBookingChange | null;
  onClose: () => void;
  onReload: () => Promise<void>;
  onReviewed: (submission: StaffPaymentSubmission) => Promise<void>;
  embedded?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { user } = useAuth();
  const canReview = hasPermission(user, permissions.paymentsReview);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accountChoice = usePaymentAccountChoice(
    canReview && submission.status === "PENDING",
  );
  const linkedChangeReady =
    !submission.bookingChangeId || linkedChange?.status === "AWAITING_PAYMENT";
  const linkedAmountMatches =
    !submission.bookingChangeId ||
    (linkedChange !== null &&
      [linkedChange.paymentRequiredAmount, linkedChange.paymentFullAmount].some(
        (amount) => amount !== null && amount === submission.amount,
      ));
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);
  const reviewing = useRef(false);
  async function review(
    task: () => Promise<StaffPaymentSubmission>,
    approving = false,
  ) {
    if (!canReview || reviewing.current || (approving && !accountChoice.ready))
      return;
    reviewing.current = true;
    if (approving) accountChoice.setLocked(true);
    setBusy(true);
    setError(null);
    try {
      await onReviewed(await task());
      window.dispatchEvent(new Event("payment-reviews-changed"));
    } catch (caught) {
      setError(errorMessage(caught));
      if (caught instanceof ApiRequestError && caught.status === 409) {
        await Promise.all([
          onReload().catch(() => undefined),
          accountChoice.refresh(),
        ]);
      } else if (
        approving &&
        caught instanceof ApiRequestError &&
        caught.status >= 400 &&
        caught.status < 500
      ) {
        accountChoice.setLocked(false);
      }
    } finally {
      reviewing.current = false;
      setBusy(false);
    }
  }
  async function refreshProof() {
    setBusy(true);
    setError(null);
    try {
      await onReload();
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }
  function reject(event: FormEvent) {
    event.preventDefault();
    void review(() => rejectPaymentSubmission(submission.id, reason.trim()));
  }
  const content = (
    <>
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {outcome && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-3 py-3 text-sm"
        >
          <p className="font-semibold">
            Payment {submission.status === "APPROVED" ? "approved" : "reviewed"}{" "}
            and reservation reloaded
          </p>
          <p className="mt-1">
            Reservation status: {outcome.status.toLowerCase()}.
          </p>
        </div>
      )}
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Detail label="Customer" value={submission.reservation.contactName} />
        <Detail label="Amount" value={money(submission.amount)} />
        <Detail
          label="Method"
          value={
            submission.method === null
              ? "Unclassified"
              : methodLabels[submission.method]
          }
        />
        <Detail
          label="Email"
          value={submission.reservation.contactEmail ?? "No email"}
        />
        <Detail
          label="External reference"
          value={submission.externalReference ?? "None"}
        />
        {submission.purpose ? (
          <Detail label="Purpose" value={purposeLabels[submission.purpose]} />
        ) : null}
        <Detail
          label="Required deposit"
          value={money(submission.reservation.requiredDepositAmount)}
        />
        <div>
          <dt className="text-xs text-muted-foreground">Status</dt>
          <dd className="mt-1">
            <StatusBadge tone={statusTone(submission.status)}>
              {statusLabels[submission.status]}
            </StatusBadge>
          </dd>
        </div>
      </dl>
      {submission.bookingChangeId ? (
        <section className="mt-5 rounded-lg border border-primary/20 bg-primary-soft p-4">
          <h3 className="text-sm font-semibold">Linked booking change</h3>
          <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            <Detail label="Change ID" value={submission.bookingChangeId} />
            {linkedChange ? (
              <>
                <Detail label="Change status" value={linkedChange.status} />
                <Detail
                  label="Payment due"
                  value={
                    linkedChange.paymentDueAt
                      ? dateTime(linkedChange.paymentDueAt)
                      : "No payment deadline"
                  }
                />
                <Detail
                  label="Required amount"
                  value={
                    linkedChange.paymentRequiredAmount
                      ? money(linkedChange.paymentRequiredAmount)
                      : "Not available"
                  }
                />
                <Detail
                  label="Full amount"
                  value={
                    linkedChange.paymentFullAmount
                      ? money(linkedChange.paymentFullAmount)
                      : "Not available"
                  }
                />
              </>
            ) : (
              <p className="text-sm text-destructive sm:col-span-2">
                The linked booking change could not be refreshed. Refresh before
                reviewing this proof.
              </p>
            )}
          </dl>
          {linkedChange && (!linkedChangeReady || !linkedAmountMatches) && (
            <p className="mt-3 text-sm text-destructive">
              Approval is unavailable because the linked change is no longer
              awaiting payment or the submitted amount does not match its saved
              payment amounts.
            </p>
          )}
          {linkedChange?.paymentDueAt ? (
            <p className="mt-3 text-xs text-muted-foreground">
              The server rechecks the payment deadline and change state when
              approval is submitted.
            </p>
          ) : null}
        </section>
      ) : null}
      <ReceivingAccountHistory snapshot={submission.receivingAccountSnapshot} />
      <section className="mt-5 border-t border-border-soft pt-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Private proof</h3>
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => void refreshProof()}
          >
            Refresh access
          </Button>
        </div>
        <a
          href={submission.proof.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex rounded-sm text-sm font-semibold text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
        >
          Open receipt in new tab
        </a>
        <object
          data={submission.proof.url}
          aria-label="Submitted payment proof"
          className="mt-3 h-80 w-full rounded-lg border border-border bg-background object-contain"
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Access expires {dateTime(submission.proof.expiresAt)}. Refresh to
          request another signed URL.
        </p>
      </section>
      {submission.status === "REJECTED" && (
        <section className="mt-5 border-t border-border-soft pt-5">
          <h3 className="text-sm font-semibold">Rejection reason</h3>
          <p className="mt-2 text-sm">{submission.rejectionReason}</p>
        </section>
      )}
      {canReview && submission.status === "PENDING" && !rejecting && (
        <PaymentAccountChoice choice={accountChoice} busy={busy} />
      )}
      {canReview && submission.status === "PENDING" && !rejecting && (
        <div className="mt-5 flex justify-end gap-2 border-t border-border-soft pt-5">
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => setRejecting(true)}
          >
            Reject
          </Button>
          <Button
            disabled={
              busy ||
              !accountChoice.ready ||
              !linkedChangeReady ||
              !linkedAmountMatches
            }
            onClick={() =>
              void review(
                () =>
                  approvePaymentSubmission(
                    submission.id,
                    accountChoice.selected,
                  ),
                true,
              )
            }
          >
            {busy ? "Reviewing…" : "Approve payment"}
          </Button>
        </div>
      )}
      {canReview && submission.status === "PENDING" && rejecting && (
        <form
          onSubmit={reject}
          className="mt-5 border-t border-border-soft pt-5"
        >
          <Field label="Rejection reason" required>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              minLength={1}
              maxLength={500}
              rows={4}
              required
              className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            />
          </Field>
          <div className="mt-4 flex justify-end gap-2">
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => setRejecting(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              disabled={busy || !reason.trim()}
            >
              {busy ? "Rejecting…" : "Reject proof"}
            </Button>
          </div>
        </form>
      )}
    </>
  );
  if (embedded) return content;
  return (
    <Dialog
      title={`Payment proof · ${submission.reservation.bookingReference}`}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      {content}
    </Dialog>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words">{value}</dd>
    </div>
  );
}
