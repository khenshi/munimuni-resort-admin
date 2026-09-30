"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  PageHeader,
  StatusBadge,
  statusTone,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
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
import { PaymentLedgerView } from "./payment-ledger-view";

const statusLabels: Record<PaymentSubmissionStatus, string> = {
  PENDING: "Pending review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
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
  const canRead = hasPermission(user, permissions.paymentsRead);
  const canReview = hasPermission(user, permissions.paymentsReview);
  const requestedView = searchParams.get("view");
  const [active, setActive] = useState<
    "ledger" | "proofs" | "booking-requests"
  >(
    requestedView === "ledger" && canRead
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
        description="Review verified payments and customer payment proofs."
      />
      {(canRead || canReview) && (
        <div
          role="group"
          aria-label="Payment views"
          className="mb-5 flex w-fit flex-wrap gap-1 rounded-[10px] border border-border bg-background p-1"
        >
          {canRead && (
            <button
              type="button"
              aria-pressed={active === "ledger"}
              className={`rounded-lg px-3.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${active === "ledger" ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
              onClick={() => setActive("ledger")}
            >
              Payment ledger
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
        <PaymentLedgerView />
      ) : active === "booking-requests" && canReview ? (
        <BookingPaymentReviewView />
      ) : (
        <PaymentProofReviewView />
      )}
    </div>
  );
}

function PaymentProofReviewView() {
  const { user } = useAuth();
  const canReview = hasPermission(user, permissions.paymentsReview);
  const [items, setItems] = useState<StaffPaymentSubmission[]>([]);
  const [status, setStatus] = useState<PaymentSubmissionStatus>("PENDING");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selected, setSelected] = useState<StaffPaymentSubmission | null>(null);
  const [outcome, setOutcome] = useState<StaffReservation | null>(null);
  const [loading, setLoading] = useState(canReview);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!canReview) return;
    setLoading(true);
    setError(null);
    try {
      const result = await listPaymentSubmissions({ status, page, limit: 20 });
      setItems(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [canReview, page, status]);
  useEffect(() => {
    void load();
  }, [load]);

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
      <h2 className="mb-2 text-lg font-bold">Payment-proof review</h2>
      <p className="mb-5 text-sm text-muted-foreground">
        Review private customer payment claims. Approval records a verified
        payment and may automatically confirm the reservation.
      </p>
      <Card className="mb-4">
        <div className="max-w-56">
          <label htmlFor="proof-status" className="sr-only">
            Submission status
          </label>
          <select
            id="proof-status"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value as PaymentSubmissionStatus);
            }}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          >
            {Object.entries(statusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </Card>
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
            title={`No ${statusLabels[status].toLowerCase()} submissions`}
            description="Payment submissions in this review state will appear here."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-200 border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-3 py-3 font-semibold">Submitted</th>
                    <th className="px-3 py-3 font-semibold">Reservation</th>
                    <th className="px-3 py-3 font-semibold">Customer</th>
                    <th className="px-3 py-3 font-semibold">Claim</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 text-right font-semibold">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-border-soft last:border-0"
                    >
                      <td className="whitespace-nowrap px-3 py-4 text-muted-foreground">
                        {dateTime(item.submittedAt)}
                      </td>
                      <td className="px-3 py-4 font-semibold">
                        {item.reservation.bookingReference}
                      </td>
                      <td className="px-3 py-4">
                        <p>{item.reservation.contactName}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.reservation.contactEmail}
                        </p>
                      </td>
                      <td className="px-3 py-4">
                        <p className="font-medium">{money(item.amount)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {methodLabels[item.method]}
                        </p>
                      </td>
                      <td className="px-3 py-4">
                        <StatusBadge tone={statusTone(item.status)}>
                          {statusLabels[item.status]}
                        </StatusBadge>
                      </td>
                      <td className="px-3 py-4 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={loadingId === item.id}
                          onClick={() => void openDetails(item)}
                        >
                          {loadingId === item.id ? "Loading…" : "Review"}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-soft pt-4">
              <p className="text-sm text-muted-foreground">
                {total} {total === 1 ? "submission" : "submissions"}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {page} of {Math.max(totalPages, 1)}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= totalPages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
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
  async function review(task: () => Promise<StaffPaymentSubmission>) {
    setBusy(true);
    setError(null);
    try {
      await onReviewed(await task());
    } catch (caught) {
      setError(errorMessage(caught));
      if (caught instanceof ApiRequestError && caught.status === 409)
        await onReload().catch(() => undefined);
    } finally {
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
      onClose={onClose}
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
        <Detail label="Method" value={methodLabels[submission.method]} />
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
        <div className="mt-5 flex justify-end gap-2 border-t border-border-soft pt-5">
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => setRejecting(true)}
          >
            Reject
          </Button>
          <Button
            disabled={busy}
            onClick={() =>
              void review(() => approvePaymentSubmission(submission.id))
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
