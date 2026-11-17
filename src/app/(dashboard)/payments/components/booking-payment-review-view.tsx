"use client";
import { VoucherPricingEvidence } from "@/components/booking/voucher-pricing-evidence";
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
} from "@/components/ui";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";

import { useUnitDeactivationRefresh } from "@/lib/accommodations/unit-deactivation-refresh";
import { listAccommodationUnits } from "@/lib/accommodations/accommodations-api";
import { ApiRequestError } from "@/lib/api";
import { useAuth } from "@/components/auth/auth-provider";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  PaymentAccountChoice,
  ReceivingAccountHistory,
  usePaymentAccountChoice,
} from "./payment-account-choice";
import {
  approveStaffBookingPaymentRequest,
  getStaffBookingPaymentRequest,
  listStaffBookingPaymentRequests,
  replaceStaffBookingPaymentRequestAssignments,
  rejectStaffBookingPaymentRequest,
} from "@/lib/booking-payments/booking-payments-api";
import type {
  BookingPaymentRequestStatus,
  StaffBookingPaymentRequest,
} from "@/lib/booking-payments/types";
import type { ReservationAssignmentInput } from "@/lib/reservations/types";

import {
  PaymentFilters,
  emptyPaymentFilters,
  paymentFilterQuery,
} from "./payment-filters";

const statusLabels: Record<BookingPaymentRequestStatus, string> = {
  PENDING_REVIEW: "Pending review",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

const extraPricingLabels = {
  FLAT: "Flat",
  PER_GUEST: "Per guest",
  PER_NIGHT: "Per night",
  PER_QUANTITY: "Per quantity",
} as const;

interface UnitOption {
  id: string;
  code: string;
  name: string;
}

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

export function BookingPaymentReviewView({
  notificationId,
}: {
  notificationId?: string | null;
}) {
  const [items, setItems] = useState<StaffBookingPaymentRequest[]>([]);
  const [filters, setFilters] = useState({
    ...emptyPaymentFilters,
    status: "PENDING_REVIEW",
  });
  const status = filters.status as BookingPaymentRequestStatus | "ALL";
  const requestSequence = useRef(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selected, setSelected] = useState<StaffBookingPaymentRequest | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const request = ++requestSequence.current;
    setLoading(true);
    setError(null);
    try {
      const result = await listStaffBookingPaymentRequests({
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
  }, [page, pageSize, status, filters]);

  useEffect(() => {
    const sequence = requestSequence;
    void load();
    return () => {
      sequence.current++;
    };
  }, [load]);

  useEffect(() => {
    if (!notificationId) return;
    let active = true;
    setLoadingId(notificationId);
    void getStaffBookingPaymentRequest(notificationId)
      .then((request) => {
        if (active) setSelected(request);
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
  }, [notificationId]);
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
      <PaymentFilters
        initialStatus="PENDING_REVIEW"
        statuses={statusLabels}
        showMethod={false}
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
            Loading booking payment requests…
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title={`No ${status === "ALL" ? "matching" : statusLabels[status].toLowerCase()} requests`}
            description="Booking payment requests in this state will appear here."
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Booking payment requests"
                columns={[
                  { width: 190 },
                  { width: 210 },
                  { width: 250 },
                  { width: 220 },
                  { width: 150 },
                  { width: 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Submitted</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Package</TableHead>
                    <TableHead>Payment</TableHead>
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
                          {item.reference}
                        </span>
                      </TableCell>
                      <TableCell>
                        <p>
                          <TruncatedText>
                            {item.booking.contact.firstName}{" "}
                            {item.booking.contact.lastName}
                          </TruncatedText>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <TruncatedText>
                            {item.booking.contact.email ?? "No email"}
                          </TruncatedText>
                        </p>
                      </TableCell>
                      <TableCell>
                        <TruncatedText>
                          {item.booking.package.name}
                        </TruncatedText>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">{money(item.amount)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Total {money(item.totalAmount)}
                        </p>
                      </TableCell>
                      <TableCell sticky>
                        <ActionPill>
                          <ActionButton
                            action="review"
                            size="sm"
                            loading={loadingId === item.id}
                            onClick={() => void open(item)}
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
        <BookingPaymentReviewDialog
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

export function BookingPaymentReviewDialog({
  request,
  onClose,
  onChanged,
}: {
  request: StaffBookingPaymentRequest;
  onClose: () => void;
  onChanged: (request: StaffBookingPaymentRequest) => void;
}) {
  const { user } = useAuth();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assignmentsOpen, setAssignmentsOpen] = useState(false);
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);
  const [unitOptions, setUnitOptions] = useState<Record<string, UnitOption[]>>(
    {},
  );
  const [selectedUnits, setSelectedUnits] = useState<Record<string, string[]>>(
    {},
  );

  async function reload() {
    const current = await getStaffBookingPaymentRequest(request.id);
    onChanged(current);
  }

  const accountChoice = usePaymentAccountChoice(
    hasPermission(user, permissions.paymentsReview) &&
      request.status === "PENDING_REVIEW" &&
      request.inventoryHeld &&
      !request.rejectionCode,
  );
  const reviewing = useRef(false);
  async function review(
    task: () => Promise<StaffBookingPaymentRequest>,
    approving = false,
    onSuccess?: () => void,
  ) {
    if (reviewing.current || (approving && !accountChoice.ready)) return;
    reviewing.current = true;
    if (approving) accountChoice.setLocked(true);
    setBusy(true);
    setError(null);
    try {
      onChanged(await task());
      window.dispatchEvent(new Event("payment-reviews-changed"));
      setRejecting(false);
      onSuccess?.();
    } catch (caught) {
      setError(errorMessage(caught));
      if (caught instanceof ApiRequestError && caught.status === 409) {
        await Promise.all([
          reload().catch(() => undefined),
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

  function reject(event: FormEvent) {
    event.preventDefault();
    void review(() =>
      rejectStaffBookingPaymentRequest(request.id, reason.trim()),
    );
  }

  const canReviewPayment = hasPermission(user, permissions.paymentsReview);
  const canApprove =
    canReviewPayment &&
    request.status === "PENDING_REVIEW" &&
    request.inventoryHeld &&
    !request.rejectionCode;
  const canReject = canReviewPayment && request.status === "PENDING_REVIEW";
  const canAssign =
    canReviewPayment &&
    hasPermission(user, permissions.reservationsAssign) &&
    request.status === "PENDING_REVIEW" &&
    request.inventoryHeld &&
    !request.rejectionCode &&
    request.booking.package.accommodationRequirements.length > 0;

  async function openAssignments() {
    setAssignmentsOpen(true);
    setAssignmentsLoading(true);
    setError(null);
    setSelectedUnits(
      Object.fromEntries(
        request.booking.package.accommodationRequirements.map((requirement) => [
          requirement.accommodationTypeId,
          request.heldUnits
            .filter(
              (unit) =>
                unit.accommodationTypeId === requirement.accommodationTypeId,
            )
            .map((unit) => unit.id),
        ]),
      ),
    );
    try {
      const entries = await Promise.all(
        request.booking.package.accommodationRequirements.map(
          async (requirement) => {
            const result = await listAccommodationUnits({
              accommodationTypeId: requirement.accommodationTypeId,
              status: "ACTIVE",
              page: 1,
              limit: 100,
            });
            const options: UnitOption[] = result.data.map((unit) => ({
              id: unit.id,
              code: unit.code,
              name: unit.name,
            }));
            for (const heldUnit of request.heldUnits.filter(
              (unit) =>
                unit.accommodationTypeId === requirement.accommodationTypeId,
            )) {
              if (!options.some((unit) => unit.id === heldUnit.id))
                options.push({
                  id: heldUnit.id,
                  code: heldUnit.code,
                  name: "Currently held",
                });
            }
            return [requirement.accommodationTypeId, options] as const;
          },
        ),
      );
      setUnitOptions(Object.fromEntries(entries));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setAssignmentsLoading(false);
    }
  }

  function toggleUnit(typeId: string, unitId: string, limit: number) {
    setSelectedUnits((current) => {
      const selected = current[typeId] ?? [];
      if (selected.includes(unitId))
        return { ...current, [typeId]: selected.filter((id) => id !== unitId) };
      if (selected.length >= limit) return current;
      return { ...current, [typeId]: [...selected, unitId] };
    });
  }

  const assignmentsComplete =
    request.booking.package.accommodationRequirements.every(
      (requirement) =>
        (selectedUnits[requirement.accommodationTypeId] ?? []).length ===
        requirement.quantity,
    );

  function saveAssignments() {
    const assignments: ReservationAssignmentInput[] =
      request.booking.package.accommodationRequirements.map((requirement) => ({
        accommodationTypeId: requirement.accommodationTypeId,
        unitIds: selectedUnits[requirement.accommodationTypeId] ?? [],
      }));
    void review(
      () =>
        replaceStaffBookingPaymentRequestAssignments(request.id, assignments),
      false,
      () => setAssignmentsOpen(false),
    );
  }

  return (
    <Dialog
      title={`Booking payment · ${request.reference}`}
      onClose={() => {
        if (!busy) onClose();
      }}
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
        <Detail
          label="Email"
          value={request.booking.contact.email ?? "No email"}
        />
        <Detail label="Package" value={request.booking.package.name} />
        <Detail
          label="Stay"
          value={`${request.booking.stay.startDate} – ${request.booking.stay.endDate}`}
        />
        <Detail
          label="Guests"
          value={String(request.booking.stay.guestCount)}
        />
        <Detail
          label="Payment option"
          value={
            request.paymentOption === "DOWNPAYMENT"
              ? `Downpayment (${request.downpaymentPercentage}%)`
              : "Full payment"
          }
        />
        <Detail
          label="Required initial amount"
          value={money(request.requiredInitialAmount)}
        />
        <Detail label="Full booking total" value={money(request.totalAmount)} />
        <Detail label="Claimed payment" value={money(request.amount)} />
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
      <ReceivingAccountHistory snapshot={request.receivingAccountSnapshot} />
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
          <div className="mt-3 min-w-0">
            <Table
              label="Booking payment requests details"
              columns={[
                { width: 220 },
                { width: 150 },
                { width: 110 },
                { width: 90 },
                { width: 110 },
              ]}
            >
              <TableHeader>
                <TableRow>
                  <TableHead className="pr-3">Extra</TableHead>
                  <TableHead>Pricing</TableHead>
                  <TableHead numeric>Unit price</TableHead>
                  <TableHead numeric>Quantity</TableHead>
                  <TableHead numeric className="pl-3">
                    Subtotal
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {request.booking.extras.map((extra) => (
                  <TableRow key={extra.id}>
                    <TableCell className="pr-3">
                      <p className="font-medium">
                        <TruncatedText>{extra.name}</TruncatedText>
                      </p>

                      {extra.effect === "EARLY_CHECK_IN" && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          <TruncatedText>
                            Early check-in at {extra.earlyCheckInTime}
                          </TruncatedText>
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      {extraPricingLabels[extra.pricingMode]}
                    </TableCell>
                    <TableCell numeric className="tabular-nums">
                      {money(extra.unitPrice)}
                    </TableCell>
                    <TableCell numeric className="tabular-nums">
                      {extra.quantity}
                    </TableCell>
                    <TableCell
                      numeric
                      className="pl-3 font-medium tabular-nums"
                    >
                      {money(extra.subtotal)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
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
          {request.booking.pricing.additionalGuestSubtotal !== undefined && (
            <Detail
              label="Additional guest subtotal"
              value={money(request.booking.pricing.additionalGuestSubtotal)}
            />
          )}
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
      {request.rejectionCode && (
        <p className="mt-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive">
          Rejection reason: {request.rejectionCode.replaceAll("_", " ")}.
        </p>
      )}
      {request.heldUnits.length > 0 && (
        <section className="mt-5 border-t border-border-soft pt-4">
          <h3 className="text-sm font-semibold">
            {request.inventoryHeld
              ? "Held physical units"
              : "Previously selected physical units"}
          </h3>
          <ul
            aria-label={
              request.inventoryHeld
                ? "Held physical units"
                : "Previously selected physical units"
            }
            className="mt-3 grid max-h-48 gap-2 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] sm:grid-cols-2"
          >
            {request.heldUnits.map((unit) => (
              <li
                key={unit.id}
                className="min-w-0 rounded-lg border border-border-soft bg-background px-3 py-2.5 text-sm font-semibold break-words text-foreground"
              >
                {unit.code}
              </li>
            ))}
          </ul>
        </section>
      )}
      {canAssign && (
        <section className="mt-5 border-t border-border-soft pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">Held-unit assignment</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                Replace the held units without approving the payment request.
              </p>
            </div>
            {!assignmentsOpen && (
              <Button
                size="sm"
                variant="secondary"
                disabled={busy}
                onClick={() => void openAssignments()}
              >
                Reassign units
              </Button>
            )}
          </div>
          {assignmentsOpen && (
            <form
              className="mt-4 rounded-lg bg-background p-3"
              onSubmit={(event) => {
                event.preventDefault();
                saveAssignments();
              }}
            >
              {assignmentsLoading ? (
                <p
                  role="status"
                  className="py-6 text-center text-sm text-muted-foreground"
                >
                  Loading active physical units…
                </p>
              ) : (
                <div className="space-y-4">
                  {request.booking.package.accommodationRequirements.map(
                    (requirement) => (
                      <fieldset key={requirement.accommodationTypeId}>
                        <legend className="text-sm font-semibold">
                          {requirement.accommodationTypeName}{" "}
                          <span className="font-normal text-muted-foreground">
                            (
                            {
                              (
                                selectedUnits[
                                  requirement.accommodationTypeId
                                ] ?? []
                              ).length
                            }{" "}
                            of {requirement.quantity})
                          </span>
                        </legend>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {(
                            unitOptions[requirement.accommodationTypeId] ?? []
                          ).map((unit) => {
                            const checked = (
                              selectedUnits[requirement.accommodationTypeId] ??
                              []
                            ).includes(unit.id);
                            const full =
                              (
                                selectedUnits[
                                  requirement.accommodationTypeId
                                ] ?? []
                              ).length >= requirement.quantity;
                            return (
                              <label
                                key={unit.id}
                                className="flex items-start gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={(!checked && full) || busy}
                                  onChange={() =>
                                    toggleUnit(
                                      requirement.accommodationTypeId,
                                      unit.id,
                                      requirement.quantity,
                                    )
                                  }
                                  className="mt-0.5"
                                />
                                <span>
                                  <b>{unit.code}</b>
                                  <span className="block text-xs text-muted-foreground">
                                    {unit.name}
                                  </span>
                                </span>
                              </label>
                            );
                          })}
                          {(unitOptions[requirement.accommodationTypeId] ?? [])
                            .length === 0 && (
                            <p className="text-sm text-muted-foreground">
                              No active units are available in this type.
                            </p>
                          )}
                        </div>
                      </fieldset>
                    ),
                  )}
                </div>
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                The backend performs the final overlap and availability check.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy}
                  onClick={() => setAssignmentsOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={busy || assignmentsLoading || !assignmentsComplete}
                >
                  {busy ? "Saving…" : "Save assignments"}
                </Button>
              </div>
            </form>
          )}
        </section>
      )}
      {canReviewPayment && (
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
          <a
            href={request.proof.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex rounded-sm text-sm font-semibold text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
          >
            Open receipt in new tab
          </a>
          <object
            data={request.proof.url}
            aria-label="Submitted payment proof"
            className="mt-3 h-96 w-full rounded-lg border border-border bg-background object-contain"
          />
          <p className="mt-2 text-xs text-muted-foreground">
            Access expires {dateTime(request.proof.expiresAt)}.
          </p>
        </section>
      )}
      <VoucherPricingEvidence pricing={request.booking.pricing} />
      {request.rejectionReason && (
        <section className="mt-5 border-t border-border-soft pt-4">
          <h3 className="text-sm font-semibold">Rejection reason</h3>
          <p className="mt-2 text-sm">{request.rejectionReason}</p>
        </section>
      )}
      {canApprove && !rejecting && (
        <PaymentAccountChoice choice={accountChoice} busy={busy} />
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
              disabled={busy || !accountChoice.ready}
              onClick={() =>
                void review(
                  () =>
                    approveStaffBookingPaymentRequest(
                      request.id,
                      accountChoice.selected,
                    ),
                  true,
                )
              }
            >
              {busy ? "Reviewing…" : "Approve payment"}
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
