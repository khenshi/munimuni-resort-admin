"use client";

import {
  ActionButton,
  ActionPill,
  Button,
  Card,
  Dialog,
  EmptyState,
  PageHeader,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePagination,
  TableRow,
  TruncatedText,
  DEFAULT_PAGE_SIZE,
  statusTone,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { useAuth } from "@/components/auth/auth-provider";
import {
  getBookingChangeRequest,
  listBookingChangeRequests,
} from "@/lib/booking-changes/booking-changes-api";
import type {
  BookingChangeKind,
  BookingChangeStatus,
  StaffBookingChange,
} from "@/lib/booking-changes/types";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { useCallback, useEffect, useRef, useState } from "react";

const statusLabels: Record<BookingChangeStatus, string> = {
  PENDING: "Pending review",
  AWAITING_CONTACT: "Awaiting guest contact",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  SUPERSEDED: "Superseded",
};
const kindLabels: Record<BookingChangeKind, string> = {
  AMENDMENT: "Amendment",
  CANCELLATION: "Cancellation",
  REVISION_HOLD: "Revision hold",
};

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
    return "Booking change requests could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to review booking changes.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "Booking changes are temporarily unavailable.";
  return error.message;
}

export function BookingChangeRequestsView() {
  const { user } = useAuth();
  const canReview = hasPermission(user, permissions.reservationsReviewRequests);
  const [status, setStatus] = useState<BookingChangeStatus | "">("PENDING");
  const [items, setItems] = useState<StaffBookingChange[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<StaffBookingChange | null>(null);
  const [loading, setLoading] = useState(canReview);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestSequence = useRef(0);

  const load = useCallback(async () => {
    if (!canReview) return;
    const request = ++requestSequence.current;
    setLoading(true);
    setError(null);
    try {
      const result = await listBookingChangeRequests({
        status: status || undefined,
        page,
        limit: pageSize,
      });
      if (request !== requestSequence.current) return;
      setItems(result.data);
      setTotal(result.total);
    } catch (caught) {
      if (request === requestSequence.current) setError(errorMessage(caught));
    } finally {
      if (request === requestSequence.current) setLoading(false);
    }
  }, [canReview, page, pageSize, status]);

  useEffect(() => {
    const sequence = requestSequence;
    void load();
    return () => {
      sequence.current++;
    };
  }, [load]);

  async function openDetails(item: StaffBookingChange) {
    setLoadingId(item.id);
    setError(null);
    try {
      setSelected(await getBookingChangeRequest(item.id));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoadingId(null);
    }
  }

  if (!canReview) {
    return (
      <Card>
        <EmptyState
          title="Access denied"
          description="You do not have permission to review booking changes."
        />
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title="Booking changes"
        description="Review guest amendments, cancellations, and revision holds against their saved booking versions."
      />
      <Card className="mb-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <label className="grid gap-1.5 text-sm font-semibold">
            <span>Request status</span>
            <select
              aria-label="Filter by request status"
              value={status}
              onChange={(event) => {
                setPage(1);
                setStatus(event.target.value as BookingChangeStatus | "");
              }}
              className="min-w-52 rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] font-normal outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm text-muted-foreground">
            {total} {total === 1 ? "request" : "requests"}
          </p>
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
            Loading booking changes…
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No booking changes found"
            description={
              status
                ? `There are no ${statusLabels[status].toLowerCase()} requests.`
                : "Guest booking changes will appear here when submitted."
            }
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Booking changes"
                columns={[
                  { width: 180 },
                  { width: 150 },
                  { width: 150 },
                  { width: 115 },
                  { width: 170 },
                  { width: 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Reservation ID</TableHead>
                    <TableHead>Request</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead numeric>Version</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead sticky>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <TruncatedText>{item.reservationId}</TruncatedText>
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold">{kindLabels[item.kind]}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.source === "GUEST"
                            ? "Guest request"
                            : "Staff action"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={statusTone(item.status)}>
                          {statusLabels[item.status]}
                        </StatusBadge>
                      </TableCell>
                      <TableCell numeric className="tabular-nums">
                        {item.bookingVersion}
                      </TableCell>
                      <TableCell>{dateTime(item.createdAt)}</TableCell>
                      <TableCell sticky>
                        <ActionPill>
                          <ActionButton
                            action="view"
                            size="sm"
                            loading={loadingId === item.id}
                            onClick={() => void openDetails(item)}
                          >
                            View
                          </ActionButton>
                        </ActionPill>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <TablePagination
              pageSize={pageSize}
              onPageSizeChange={(size) => {
                setPage(1);
                setPageSize(size);
              }}
              page={page}
              totalPages={Math.max(Math.ceil(total / pageSize), 1)}
              total={total}
              count={items.length}
              disabled={loading}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
      {selected && (
        <BookingChangeRequestDialog
          request={selected}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  );
}

function BookingChangeRequestDialog({
  request,
  onClose,
}: {
  request: StaffBookingChange;
  onClose: () => void;
}) {
  return (
    <Dialog
      title={`${kindLabels[request.kind]} request`}
      size="2xl"
      onClose={onClose}
      description={
        <>
          <StatusBadge tone={statusTone(request.status)}>
            {statusLabels[request.status]}
          </StatusBadge>
          <span>Reservation {request.reservationId}</span>
        </>
      }
    >
      <div className="grid gap-8 lg:grid-cols-2">
        <Details
          title="Request"
          rows={[
            ["Source", request.source === "GUEST" ? "Guest" : "Staff"],
            ["Booking version", String(request.bookingVersion)],
            ["Submitted", dateTime(request.createdAt)],
            [
              "Decided",
              request.decidedAt ? dateTime(request.decidedAt) : "Not decided",
            ],
            ["Guest reason", request.guestReason ?? "None provided"],
            ["Guest message", request.guestMessage ?? "None provided"],
          ]}
        />
        {request.feeQuote ? (
          <Details
            title="Server fee quote"
            rows={[
              ["Configured fee", money(request.feeQuote.configuredFee)],
              ["Applied fee", money(request.feeQuote.appliedFee)],
              [
                "Refundable before fee",
                money(request.feeQuote.refundableBeforeFee),
              ],
              ["Net refund", money(request.feeQuote.netRefund)],
              ["Balance due", money(request.feeQuote.balanceDue)],
              ["Available payments", money(request.feeQuote.availablePayments)],
            ]}
          />
        ) : (
          <Details
            title="Server fee quote"
            rows={[["Quote", "Not available"]]}
          />
        )}
      </div>
      {request.proposal && (
        <Details
          title="Proposed booking"
          rows={[
            ["Package", request.proposal.package.name],
            [
              "Stay",
              `${request.proposal.stay.startDate} – ${request.proposal.stay.endDate}`,
            ],
            ["Guests", String(request.proposal.stay.guestCount)],
            ["Total", money(request.proposal.pricing.totalAmount)],
            [
              "Extras",
              request.proposal.extras.length
                ? request.proposal.extras.map((extra) => extra.name).join(", ")
                : "None",
            ],
          ]}
        />
      )}
      {request.settlement && (
        <Details
          title="Saved settlement"
          rows={[
            ["Agreed amount", money(request.settlement.agreedAmount)],
            ["Retained fee", money(request.settlement.retainedFee)],
            ["Refunded", money(request.settlement.refundedAmount)],
            ["Remaining", money(request.settlement.remainingAmount)],
          ]}
        />
      )}
      <p
        role="status"
        className="mt-6 rounded-lg bg-background px-3 py-2 text-sm text-muted-foreground"
      >
        This review is read-only until fee preview and decision controls are
        connected.
      </p>
    </Dialog>
  );
}

function Details({
  title,
  rows,
}: {
  title: string;
  rows: Array<[string, string]>;
}) {
  return (
    <section className="mt-6 first:mt-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="mt-3 grid gap-3 text-sm">
        {rows.map(([label, value]) => (
          <div
            key={label}
            className="grid gap-1 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] sm:gap-3"
          >
            <dt className="text-xs font-semibold text-muted-foreground">
              {label}
            </dt>
            <dd className="break-words text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
