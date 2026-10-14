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
import { useSearchParams } from "next/navigation";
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
import type {
  PaymentSubmissionStatus,
  StaffPaymentSubmission,
} from "@/lib/payments/types";
import { getReservation } from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";
import { BookingPaymentReviewView } from "./booking-payment-review-view";
import { PaymentLedgerView } from "./payment-ledger-table";
import { ReservationPaymentLedgerView } from "./payment-ledger-view";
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
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The payment service is temporarily unavailable.";
  return error.message;
}
function assignmentNeeded(reservation: StaffReservation): boolean {
  const required = reservation.package.accommodationRequirements.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  return (
    reservation.status === "PENDING" &&
    reservation.deposit.satisfied &&
    reservation.package.type === "OVERNIGHT" &&
    reservation.unitAssignments.length < required
  );
}

export function PaymentsView() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const canRead = hasPermission(user, permissions.revenueRead);
  const canReadPayments = hasPermission(user, permissions.paymentsRead);
  const canReview = hasPermission(user, permissions.paymentsReview);
  const canShowLedger = canRead || canReadPayments;
  const requestedView = searchParams.get("view");
  const notificationId = searchParams.get("notification");
  const [active, setActive] = useState<
    "ledger" | "proofs" | "booking-requests"
  >(
    requestedView === "ledger" && canShowLedger
      ? "ledger"
      : requestedView === "proofs" && canReview
        ? "proofs"
        : requestedView === "booking-requests" && canReview
          ? "booking-requests"
          : canReview
            ? "booking-requests"
            : "ledger",
  );

  return (
    <div>
      <PageHeader
        title="Revenue & collections"
        description="Review revenue transactions and customer payment proofs."
      />
      {(canShowLedger || canReview) && (
        <div
          role="group"
          aria-label="Payment views"
          className="mb-5 flex w-fit flex-wrap gap-1 rounded-[10px] border border-border bg-background p-1"
        >
          {canShowLedger && (
            <button
              type="button"
              aria-pressed={active === "ledger"}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active === "ledger" ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              onClick={() => setActive("ledger")}
            >
              {canRead ? "Payment ledger" : "Reservation history"}
            </button>
          )}
          {canReview && (
            <>
              <button
                type="button"
                aria-pressed={active === "booking-requests"}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active === "booking-requests" ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                onClick={() => setActive("booking-requests")}
              >
                New booking review
              </button>
              <button
                type="button"
                aria-pressed={active === "proofs"}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active === "proofs" ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                onClick={() => setActive("proofs")}
              >
                Legacy proof review
              </button>
            </>
          )}
        </div>
      )}
      {active === "ledger" && canRead ? (
        <>
          <RevenueOverview />
          <PaymentLedgerView />
        </>
      ) : active === "ledger" && canReadPayments ? (
        <ReservationPaymentLedgerView />
      ) : active === "booking-requests" && canReview ? (
        <BookingPaymentReviewView notificationId={notificationId} />
      ) : !canRead && canReadPayments && !canReview ? (
        <ReservationPaymentLedgerView />
      ) : (
        <PaymentProofReviewView notificationId={notificationId} />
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
  const [outcome, setOutcome] = useState<StaffReservation | null>(null);
  const [loading, setLoading] = useState(canReview);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
    void getPaymentSubmission(notificationId)
      .then((submission) => {
        if (active) setSelected(submission);
      })
      .catch((caught) => {
        if (active) setError(errorMessage(caught));
      })
      .finally(() => {
        if (active) setLoadingId(null);
      });
    return () => {
      active = false;
    };
  }, [canReview, notificationId]);

  async function openDetails(item: StaffPaymentSubmission) {
    setLoadingId(item.id);
    setError(null);
    setOutcome(null);
    try {
      setSelected(await getPaymentSubmission(item.id));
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
            setOutcome(null);
          }}
          onReload={async () =>
            setSelected(await getPaymentSubmission(selected.id))
          }
          onReviewed={afterReview}
        />
      )}
    </div>
  );
}

function ProofDialog({
  submission,
  outcome,
  onClose,
  onReload,
  onReviewed,
}: {
  submission: StaffPaymentSubmission;
  outcome: StaffReservation | null;
  onClose: () => void;
  onReload: () => Promise<void>;
  onReviewed: (submission: StaffPaymentSubmission) => Promise<void>;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const accountChoice = usePaymentAccountChoice(
    submission.status === "PENDING",
  );
  const reviewing = useRef(false);
  async function review(
    task: () => Promise<StaffPaymentSubmission>,
    approving = false,
  ) {
    if (reviewing.current || (approving && !accountChoice.ready)) return;
    reviewing.current = true;
    if (approving) accountChoice.setLocked(true);
    setBusy(true);
    setError(null);
    try {
      await onReviewed(await task());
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
  return (
    <Dialog
      title={`Payment proof · ${submission.reservation.bookingReference}`}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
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
            Payment approved and reservation reloaded
          </p>
          <p className="mt-1">
            Reservation status: {outcome.status.toLowerCase()}.
          </p>
          {assignmentNeeded(outcome) && (
            <p className="mt-1 font-medium text-destructive">
              Deposit is satisfied, but physical-unit assignment still requires
              staff follow-up. Do not request another payment.
            </p>
          )}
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
          label="Payment deadline"
          value={
            submission.reservation.paymentDeadline === null
              ? "No deadline"
              : dateTime(submission.reservation.paymentDeadline)
          }
        />
        <Detail
          label="External reference"
          value={submission.externalReference ?? "None"}
        />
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
        <object
          data={submission.proof.url}
          aria-label="Submitted payment proof"
          className="mt-3 h-80 w-full rounded-lg border border-border bg-background object-contain"
        >
          <a
            href={submission.proof.url}
            target="_blank"
            rel="noreferrer"
            className="text-primary underline"
          >
            Open payment proof in a new tab
          </a>
        </object>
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
      {submission.status === "PENDING" && !rejecting && (
        <PaymentAccountChoice choice={accountChoice} busy={busy} />
      )}
      {submission.status === "PENDING" && !rejecting && (
        <div className="mt-5 flex justify-end gap-2 border-t border-border-soft pt-5">
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => setRejecting(true)}
          >
            Reject
          </Button>
          <Button
            disabled={busy || !accountChoice.ready}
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
      {submission.status === "PENDING" && rejecting && (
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
