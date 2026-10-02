"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Button, Card, Dialog, EmptyState, Field } from "@/components/ui";
import { useUnitDeactivationRefresh } from "@/lib/accommodations/unit-deactivation-refresh";
import { ApiRequestError } from "@/lib/api";
import {
  approveStaffBookingPaymentRequest,
  getStaffBookingPaymentRequest,
  listStaffBookingPaymentRequests,
  rejectStaffBookingPaymentRequest,
} from "@/lib/booking-payments/booking-payments-api";
import type {
  BookingPaymentRequestStatus,
  StaffBookingPaymentRequest,
} from "@/lib/booking-payments/types";

const statusLabels: Record<BookingPaymentRequestStatus, string> = {
  PENDING_REVIEW: "Pending review",
  REQUIRES_RECONCILIATION: "Requires reconciliation",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

const extraPricingLabels = {
  FLAT: "Flat",
  PER_GUEST: "Per guest",
  PER_NIGHT: "Per night",
  PER_QUANTITY: "Per quantity",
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
    return "Booking payment requests could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to review booking payment requests.";
  if (error.status === 404)
    return "This booking payment request is no longer available.";
  if (error.status === 409)
    return `${error.message} The current request has been reloaded.`;
  if (error.status === 429)
    return "Too many review requests. Please wait before trying again.";
  if (error.status === 502)
    return "The request was loaded, but private proof access could not be refreshed.";
  if (error.status === 503)
    return "The payment review service is temporarily unavailable.";
  return error.message;
}

export function BookingPaymentReviewView() {
  const [items, setItems] = useState<StaffBookingPaymentRequest[]>([]);
  const [status, setStatus] =
    useState<BookingPaymentRequestStatus>("PENDING_REVIEW");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selected, setSelected] = useState<StaffBookingPaymentRequest | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listStaffBookingPaymentRequests({
        status,
        page,
        limit: 20,
      });
      setItems(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [page, status]);

  useEffect(() => {
    void load();
  }, [load]);
  const refreshUnitAssignments = useCallback(() => {
    void load();
    if (selected) {
      void getStaffBookingPaymentRequest(selected.id)
        .then(setSelected)
        .catch(() => setSelected(null));
    }
  }, [load, selected]);
  useUnitDeactivationRefresh(refreshUnitAssignments);

  async function open(item: StaffBookingPaymentRequest) {
    setLoadingId(item.id);
    setError(null);
    try {
      setSelected(await getStaffBookingPaymentRequest(item.id));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div>
      <Card className="mb-4">
        <div className="max-w-64">
          <label htmlFor="booking-request-status" className="sr-only">
            Booking payment status
          </label>
          <select
            id="booking-request-status"
            value={status}
            onChange={(event) => {
              setPage(1);
              setStatus(event.target.value as BookingPaymentRequestStatus);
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
            Loading booking payment requests…
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title={`No ${statusLabels[status].toLowerCase()} requests`}
            description="Booking payment requests in this state will appear here."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-220 border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-3 py-3 font-semibold">Submitted</th>
                    <th className="px-3 py-3 font-semibold">Reference</th>
                    <th className="px-3 py-3 font-semibold">Customer</th>
                    <th className="px-3 py-3 font-semibold">Package</th>
                    <th className="px-3 py-3 font-semibold">Payment</th>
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
                        {item.reference}
                      </td>
                      <td className="px-3 py-4">
                        <p>
                          {item.booking.contact.firstName}{" "}
                          {item.booking.contact.lastName}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.booking.contact.email}
                        </p>
                      </td>
                      <td className="px-3 py-4">{item.booking.package.name}</td>
                      <td className="px-3 py-4">
                        <p className="font-medium">{money(item.amount)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Total {money(item.totalAmount)}
                        </p>
                      </td>
                      <td className="px-3 py-4 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={loadingId === item.id}
                          onClick={() => void open(item)}
                        >
                          Review
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-soft pt-4">
              <p className="text-sm text-muted-foreground">
                {total} {total === 1 ? "request" : "requests"}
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
        <ReviewDialog
          request={selected}
          onClose={() => setSelected(null)}
          onChanged={(updated) => {
            setSelected(updated);
            void load();
          }}
        />
      )}
    </div>
  );
}

function ReviewDialog({
  request,
  onClose,
  onChanged,
}: {
  request: StaffBookingPaymentRequest;
  onClose: () => void;
  onChanged: (request: StaffBookingPaymentRequest) => void;
}) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    const current = await getStaffBookingPaymentRequest(request.id);
    onChanged(current);
  }

  async function review(task: () => Promise<StaffBookingPaymentRequest>) {
    setBusy(true);
    setError(null);
    try {
      onChanged(await task());
      setRejecting(false);
    } catch (caught) {
      setError(errorMessage(caught));
      if (caught instanceof ApiRequestError && caught.status === 409)
        await reload().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  function reject(event: FormEvent) {
    event.preventDefault();
    void review(() =>
      rejectStaffBookingPaymentRequest(request.id, reason.trim()),
    );
  }

  const canApprove = request.status === "PENDING_REVIEW" && !request.conflict;
  const canReject =
    request.status === "PENDING_REVIEW" ||
    request.status === "REQUIRES_RECONCILIATION";

  return (
    <Dialog
      title={`Booking payment · ${request.reference}`}
      onClose={onClose}
      size="lg"
    >
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {request.bookingReference && (
        <p
          role="status"
          className="mb-4 rounded-lg bg-primary-soft px-3 py-2 text-sm"
        >
          Confirmed booking: <b>{request.bookingReference}</b>
        </p>
      )}
      <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Status" value={statusLabels[request.status]} />
        <Detail
          label="Customer"
          value={`${request.booking.contact.firstName} ${request.booking.contact.lastName}`}
        />
        <Detail label="Email" value={request.booking.contact.email} />
        <Detail label="Package" value={request.booking.package.name} />
        <Detail
          label="Stay"
          value={`${request.booking.stay.startDate} – ${request.booking.stay.endDate}`}
        />
        <Detail
          label="Guests"
          value={String(request.booking.stay.guestCount)}
        />
        <Detail label="Saved total" value={money(request.totalAmount)} />
        <Detail label="Claimed payment" value={money(request.amount)} />
        <Detail label="Method" value={request.method.replaceAll("_", " ")} />
        <Detail
          label="External reference"
          value={request.externalReference ?? "None"}
        />
        <Detail
          label="Inventory held"
          value={request.inventoryHeld ? "Yes" : "No"}
        />
        <Detail label="Submitted" value={dateTime(request.submittedAt)} />
        {request.reviewedBy && (
          <Detail
            label="Reviewed by"
            value={`${request.reviewedBy.firstName} ${request.reviewedBy.lastName}`}
          />
        )}
        {request.reviewedAt && (
          <Detail label="Reviewed" value={dateTime(request.reviewedAt)} />
        )}
      </dl>
      <section className="mt-5 border-t border-border-soft pt-5">
        <h3 className="text-sm font-semibold">Saved booking extras</h3>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          These values were saved when the request was submitted and are not
          resolved from the current Extras catalog.
        </p>
        {request.booking.extras.length === 0 ? (
          <p className="mt-3 text-sm text-foreground-muted">
            No extras were selected.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-150 border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-soft text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-semibold">Extra</th>
                  <th className="px-3 py-2 font-semibold">Pricing</th>
                  <th className="px-3 py-2 text-right font-semibold">
                    Unit price
                  </th>
                  <th className="px-3 py-2 text-right font-semibold">
                    Quantity
                  </th>
                  <th className="py-2 pl-3 text-right font-semibold">
                    Subtotal
                  </th>
                </tr>
              </thead>
              <tbody>
                {request.booking.extras.map((extra) => (
                  <tr
                    key={extra.id}
                    className="border-b border-border-soft last:border-0"
                  >
                    <td className="py-3 pr-3">
                      <p className="font-medium">{extra.name}</p>
                      {extra.effect === "EARLY_CHECK_IN" && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Early check-in at {extra.earlyCheckInTime}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {extraPricingLabels[extra.pricingMode]}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {money(extra.unitPrice)}
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">
                      {extra.quantity}
                    </td>
                    <td className="py-3 pl-3 text-right font-medium tabular-nums">
                      {money(extra.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <dl className="mt-4 grid gap-3 rounded-lg bg-background p-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <Detail
            label="Package subtotal"
            value={money(request.booking.pricing.packageSubtotal)}
          />
          <Detail
            label="Entrance subtotal"
            value={money(request.booking.pricing.entranceSubtotal)}
          />
          <Detail
            label="Extras subtotal"
            value={money(request.booking.pricing.extrasSubtotal)}
          />
          <Detail
            label="Full booking total"
            value={money(request.booking.pricing.totalAmount)}
          />
        </dl>
      </section>
      <section className="mt-5 border-t border-border-soft pt-5">
        <h3 className="text-sm font-semibold">Saved effective schedule</h3>
        <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
          <Detail
            label="Check-in"
            value={`${dateTime(request.booking.schedule.scheduledCheckInAt)} (${request.booking.schedule.checkInTime})`}
          />
          <Detail
            label="Check-out"
            value={`${dateTime(request.booking.schedule.scheduledCheckOutAt)} (${request.booking.schedule.checkOutTime})`}
          />
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">
          Timezone: {request.booking.schedule.timezone}
        </p>
      </section>
      {request.conflict && (
        <p className="mt-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive">
          Conflict: {request.conflict.replaceAll("_", " ")}. Reconciliation
          requests cannot be approved directly.
        </p>
      )}
      {request.heldUnits.length > 0 && (
        <section className="mt-5 border-t border-border-soft pt-4">
          <h3 className="text-sm font-semibold">Held physical units</h3>
          <p className="mt-2 text-sm text-foreground-muted">
            {request.heldUnits.map((unit) => unit.code).join(", ")}
          </p>
        </section>
      )}
      <section className="mt-5 border-t border-border-soft pt-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Private payment proof</h3>
          <Button
            size="sm"
            variant="secondary"
            disabled={busy}
            onClick={() => void reload()}
          >
            Refresh access
          </Button>
        </div>
        <object
          data={request.proof.url}
          aria-label="Submitted full-payment proof"
          className="mt-3 h-96 w-full rounded-lg border border-border bg-background object-contain"
        >
          <a
            href={request.proof.url}
            target="_blank"
            rel="noreferrer"
            className="text-primary underline"
          >
            Open payment proof in a new tab
          </a>
        </object>
        <p className="mt-2 text-xs text-muted-foreground">
          Access expires {dateTime(request.proof.expiresAt)}.
        </p>
      </section>
      {request.rejectionReason && (
        <section className="mt-5 border-t border-border-soft pt-4">
          <h3 className="text-sm font-semibold">Rejection reason</h3>
          <p className="mt-2 text-sm">{request.rejectionReason}</p>
        </section>
      )}
      {canReject && !rejecting && (
        <div className="mt-5 flex justify-end gap-2 border-t border-border-soft pt-5">
          <Button
            variant="danger"
            disabled={busy}
            onClick={() => setRejecting(true)}
          >
            Reject
          </Button>
          {canApprove && (
            <Button
              disabled={busy}
              onClick={() =>
                void review(() => approveStaffBookingPaymentRequest(request.id))
              }
            >
              {busy ? "Reviewing…" : "Approve full payment"}
            </Button>
          )}
        </div>
      )}
      {canReject && rejecting && (
        <form
          className="mt-5 border-t border-border-soft pt-5"
          onSubmit={reject}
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
              {busy ? "Rejecting…" : "Reject request"}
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
