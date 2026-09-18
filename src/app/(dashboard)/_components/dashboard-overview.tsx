"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Clock3,
  CreditCard,
  RefreshCw,
  Search,
  UsersRound,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  Button,
  Card,
  PageHeader,
  StatusBadge,
  statusTone,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { listPaymentSubmissions } from "@/lib/payments/payment-submissions-api";
import type { StaffPaymentSubmission } from "@/lib/payments/types";
import { listReservations } from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";

const reservationStatus: Record<StaffReservation["status"], string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

function manilaDate(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );
  return `${value.year}-${value.month}-${value.day}`;
}

function displayDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function requiredUnits(reservation: StaffReservation): number {
  return reservation.package.accommodationRequirements.reduce(
    (total, requirement) => total + requirement.quantity,
    0,
  );
}

function needsAssignment(reservation: StaffReservation): boolean {
  const required = requiredUnits(reservation);
  return (
    reservation.status === "PENDING" &&
    reservation.deposit.satisfied &&
    required > 0 &&
    reservation.unitAssignments.length < required
  );
}

function deadlineIsSoon(reservation: StaffReservation): boolean {
  if (reservation.status !== "PENDING" || reservation.deposit.satisfied) {
    return false;
  }
  const deadline = new Date(reservation.deposit.paymentDeadline).getTime();
  const now = Date.now();
  return deadline >= now && deadline <= now + 48 * 60 * 60 * 1000;
}

function dashboardError(error: unknown, area: string): string {
  if (error instanceof ApiRequestError) {
    if (error.status === 403)
      return `You do not have permission to load ${area}.`;
    if (error.status === 503) return `${area} are temporarily unavailable.`;
    return error.message;
  }
  return `${area} could not be loaded. Please try again.`;
}

export function DashboardOverview() {
  const { user } = useAuth();
  const canReadReservations = hasPermission(user, permissions.reservationsRead);
  const canCreateReservation = hasPermission(
    user,
    permissions.reservationsCreate,
  );
  const canAssign = hasPermission(user, permissions.reservationsAssign);
  const canReviewPayments = hasPermission(user, permissions.paymentsReview);
  const canRecordPayments = hasPermission(user, permissions.paymentsCreate);
  const canReadGuests = hasPermission(user, permissions.guestsRead);

  const [todayReservations, setTodayReservations] = useState<
    StaffReservation[]
  >([]);
  const [todayTotal, setTodayTotal] = useState(0);
  const [pendingReservations, setPendingReservations] = useState<
    StaffReservation[]
  >([]);
  const [recentReservations, setRecentReservations] = useState<
    StaffReservation[]
  >([]);
  const [paymentProofs, setPaymentProofs] = useState<StaffPaymentSubmission[]>(
    [],
  );
  const [paymentProofTotal, setPaymentProofTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState<string[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setErrors([]);
    const nextErrors: string[] = [];
    const today = manilaDate();

    if (canReadReservations) {
      const [todayResult, pendingResult, recentResult] =
        await Promise.allSettled([
          listReservations({ from: today, to: today, page: 1, limit: 8 }),
          listReservations({ status: "PENDING", page: 1, limit: 100 }),
          listReservations({ page: 1, limit: 100 }),
        ]);

      if (todayResult.status === "fulfilled") {
        setTodayReservations(todayResult.value.data);
        setTodayTotal(todayResult.value.pagination.total);
      } else {
        nextErrors.push(
          dashboardError(todayResult.reason, "today's reservations"),
        );
      }
      if (pendingResult.status === "fulfilled") {
        setPendingReservations(pendingResult.value.data);
      } else {
        nextErrors.push(
          dashboardError(pendingResult.reason, "reservation alerts"),
        );
      }
      if (recentResult.status === "fulfilled") {
        setRecentReservations(
          [...recentResult.value.data].sort(
            (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
          ),
        );
      } else {
        nextErrors.push(
          dashboardError(recentResult.reason, "reservation activity"),
        );
      }
    }

    if (canReviewPayments) {
      try {
        const result = await listPaymentSubmissions({
          status: "PENDING",
          page: 1,
          limit: 5,
        });
        setPaymentProofs(result.data);
        setPaymentProofTotal(result.pagination.total);
      } catch (error) {
        nextErrors.push(dashboardError(error, "payment proofs"));
      }
    }

    setErrors(nextErrors);
    setLoading(false);
  }, [canReadReservations, canReviewPayments]);

  useEffect(() => {
    void load();
  }, [load]);

  const expiring = useMemo(
    () => pendingReservations.filter(deadlineIsSoon).slice(0, 5),
    [pendingReservations],
  );
  const assignments = useMemo(
    () => pendingReservations.filter(needsAssignment).slice(0, 5),
    [pendingReservations],
  );
  const departures = useMemo(
    () =>
      recentReservations.filter((item) => item.stay.endDate === manilaDate()),
    [recentReservations],
  );
  const incompleteGuests = useMemo(
    () =>
      recentReservations.filter(
        (item) =>
          ["PENDING", "CONFIRMED"].includes(item.status) &&
          !item.occupantRegistration.complete,
      ),
    [recentReservations],
  );
  const outstandingBalances = useMemo(
    () =>
      recentReservations.filter(
        (item) =>
          ["PENDING", "CONFIRMED"].includes(item.status) &&
          Number(item.paymentSummary.balanceDue) > 0,
      ),
    [recentReservations],
  );
  const attentionCount =
    (canReviewPayments ? paymentProofTotal : 0) +
    expiring.length +
    assignments.length;

  return (
    <div>
      <PageHeader title="Operations overview">
        <Button
          variant="secondary"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw aria-hidden="true" size={15} />
          Refresh
        </Button>
        {canCreateReservation && (
          <Link
            href="/bookings?action=create"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-[9px] border border-primary bg-primary px-4 py-2 text-[13.5px] font-semibold tracking-[-0.01em] text-white! shadow-[0_1px_2px_rgba(0,0,0,0.06)] transition-colors hover:border-primary-hover hover:bg-primary-hover focus-visible:ring-3 focus-visible:ring-primary/30"
          >
            <CalendarPlus aria-hidden="true" size={16} />
            New reservation
          </Link>
        )}
      </PageHeader>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-5">
        <p className="text-sm text-muted-foreground">
          Live reservation and payment queues for today.
        </p>
        {!loading && (canReadReservations || canReviewPayments) && (
          <p className="text-sm font-medium text-foreground-muted">
            {attentionCount === 0
              ? "No urgent items in the loaded queues"
              : `${attentionCount} item${attentionCount === 1 ? "" : "s"} need attention`}
          </p>
        )}
      </div>

      {errors.length > 0 && (
        <div
          role="alert"
          className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{errors.join(" ")}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}

      {!canReadReservations && !canReviewPayments ? (
        <Card>
          <div className="py-12 text-center">
            <CheckCircle2 className="mx-auto mb-3 text-primary" size={28} />
            <h2 className="text-base font-semibold">Your workspace is ready</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
              Operational queues will appear here when your role is granted
              reservation or payment-review access.
            </p>
          </div>
        </Card>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(19rem,0.85fr)]">
          <div className="grid min-w-0 gap-5">
            {canReadReservations && (
              <Card
                title={`Arrivals today${loading ? "" : ` · ${todayTotal}`}`}
                action={
                  <Link
                    href="/bookings?queue=arrivals"
                    className="flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover focus-visible:ring-3 focus-visible:ring-primary/30"
                  >
                    View bookings <ArrowRight aria-hidden="true" size={14} />
                  </Link>
                }
              >
                {loading ? (
                  <LoadingLine label="Loading today's reservations…" />
                ) : todayReservations.length === 0 ? (
                  <QuietState
                    icon={CheckCircle2}
                    title="No arrivals scheduled today"
                    description="New reservations for today will appear here automatically."
                  />
                ) : (
                  <div className="divide-y divide-border-soft">
                    {todayReservations.map((reservation) => (
                      <ReservationRow
                        key={reservation.id}
                        reservation={reservation}
                      />
                    ))}
                  </div>
                )}
              </Card>
            )}

            {canReadReservations && (
              <Card
                title="Reservation activity"
                action={
                  <Link
                    href="/bookings"
                    className="text-xs font-semibold text-primary hover:text-primary-hover focus-visible:ring-3 focus-visible:ring-primary/30"
                  >
                    Open all
                  </Link>
                }
              >
                {loading ? (
                  <LoadingLine label="Loading reservation activity…" />
                ) : recentReservations.length === 0 ? (
                  <QuietState
                    icon={Clock3}
                    title="No reservation activity"
                    description="Recent backend reservation updates will be shown here."
                  />
                ) : (
                  <div className="divide-y divide-border-soft">
                    {recentReservations.slice(0, 5).map((reservation) => (
                      <div
                        key={reservation.id}
                        className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                      >
                        <span className="size-2 shrink-0 rounded-full bg-primary" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">
                            {reservation.bookingReference} ·{" "}
                            {reservation.contact.firstName}{" "}
                            {reservation.contact.lastName}
                          </p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <StatusBadge tone={statusTone(reservation.status)}>
                              {reservationStatus[reservation.status]}
                            </StatusBadge>
                            <span className="text-xs text-muted-foreground">
                              Updated {displayDateTime(reservation.updatedAt)}
                            </span>
                          </div>
                        </div>
                        <Link
                          href={`/bookings?search=${encodeURIComponent(reservation.bookingReference)}`}
                          aria-label={`Open reservation ${reservation.bookingReference}`}
                          className="rounded-lg p-2 text-muted-foreground hover:bg-background hover:text-primary focus-visible:ring-3 focus-visible:ring-primary/30"
                        >
                          <ArrowRight aria-hidden="true" size={15} />
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            )}
          </div>

          <aside className="grid content-start gap-5">
            <Card title="Needs attention">
              {loading ? (
                <LoadingLine label="Checking operational queues…" />
              ) : attentionCount === 0 ? (
                <QuietState
                  icon={CheckCircle2}
                  title="Queues are clear"
                  description="There are no urgent items in the currently loaded queues."
                />
              ) : (
                <div className="grid gap-2">
                  {canReviewPayments && (
                    <AttentionLink
                      href="/payments"
                      icon={CreditCard}
                      count={paymentProofTotal}
                      label="Payment proofs"
                      detail={
                        paymentProofs[0]
                          ? `Oldest shown: ${displayDateTime(paymentProofs[0].submittedAt)}`
                          : "Awaiting review"
                      }
                    />
                  )}
                  {canReadReservations && (
                    <AttentionLink
                      href="/bookings"
                      icon={Clock3}
                      count={expiring.length}
                      label="Deadlines within 48 hours"
                      detail="Pending deposits"
                    />
                  )}
                  {canAssign && (
                    <AttentionLink
                      href="/bookings"
                      icon={AlertCircle}
                      count={assignments.length}
                      label="Need unit assignment"
                      detail="Deposit satisfied"
                    />
                  )}
                </div>
              )}
            </Card>

            {canReadReservations && (
              <Card title="Reservation queues">
                <div className="grid gap-1">
                  <QueueLink
                    href="/bookings?queue=arrivals"
                    label="Arrivals today"
                    count={todayTotal}
                  />
                  <QueueLink
                    href="/bookings?queue=departures"
                    label="Departures today"
                    count={departures.length}
                  />
                  <QueueLink
                    href="/bookings?queue=expiring"
                    label="Expiring soon"
                    count={expiring.length}
                  />
                  <QueueLink
                    href="/bookings?queue=incomplete-guests"
                    label="Incomplete guest registrations"
                    count={incompleteGuests.length}
                  />
                  <QueueLink
                    href="/bookings?queue=assignment"
                    label="Awaiting unit assignment"
                    count={assignments.length}
                  />
                  <QueueLink
                    href="/bookings?queue=balance"
                    label="Outstanding balances"
                    count={outstandingBalances.length}
                  />
                </div>
              </Card>
            )}

            <Card title="Quick actions">
              <nav aria-label="Quick actions" className="grid gap-1">
                {canCreateReservation && (
                  <QuickLink
                    href="/bookings?action=create"
                    icon={CalendarPlus}
                    label="Create reservation"
                  />
                )}
                {canReadReservations && (
                  <QuickLink
                    href="/bookings?action=search"
                    icon={Search}
                    label="Search by booking reference"
                  />
                )}
                {canRecordPayments && (
                  <QuickLink
                    href="/payments?view=ledger&action=record"
                    icon={CreditCard}
                    label="Record payment"
                  />
                )}
                {canReviewPayments && (
                  <QuickLink
                    href="/payments?view=proofs"
                    icon={CreditCard}
                    label="Review payment proof"
                  />
                )}
                {canAssign && (
                  <QuickLink
                    href="/bookings?queue=assignment"
                    icon={AlertCircle}
                    label="Assign accommodation"
                  />
                )}
                {canReadGuests && (
                  <QuickLink
                    href="/guests"
                    icon={UsersRound}
                    label="Open guest directory"
                  />
                )}
              </nav>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}

function ReservationRow({ reservation }: { reservation: StaffReservation }) {
  return (
    <div className="grid gap-3 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-center">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">
          {reservation.contact.firstName} {reservation.contact.lastName}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {reservation.bookingReference} · {reservation.package.name} ·{" "}
          {reservation.stay.guestCount} guest
          {reservation.stay.guestCount === 1 ? "" : "s"}
        </p>
      </div>
      <div className="text-xs sm:text-right">
        <p className="font-semibold text-foreground-muted">
          {reservationStatus[reservation.status]}
        </p>
        <p className="mt-0.5 text-muted-foreground">
          {reservation.unitAssignments.length
            ? `${reservation.unitAssignments.length} unit${reservation.unitAssignments.length === 1 ? "" : "s"}`
            : "No unit assigned"}
        </p>
      </div>
      <Link
        href={`/bookings?search=${encodeURIComponent(reservation.bookingReference)}`}
        className="justify-self-start rounded-lg px-3 py-2 text-xs font-semibold text-primary hover:bg-primary-soft focus-visible:ring-3 focus-visible:ring-primary/30 sm:justify-self-end"
      >
        Details
      </Link>
    </div>
  );
}

function LoadingLine({ label }: { label: string }) {
  return (
    <p
      role="status"
      className="py-10 text-center text-sm text-muted-foreground"
    >
      {label}
    </p>
  );
}

function QuietState({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof CheckCircle2;
  title: string;
  description: string;
}) {
  return (
    <div className="py-7 text-center">
      <Icon
        aria-hidden="true"
        className="mx-auto mb-2 text-muted-foreground"
        size={22}
      />
      <p className="text-sm font-semibold">{title}</p>
      <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

function AttentionLink({
  href,
  icon: Icon,
  count,
  label,
  detail,
}: {
  href: string;
  icon: typeof CreditCard;
  count: number;
  label: string;
  detail: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-xl px-2 py-2.5 hover:bg-background focus-visible:ring-3 focus-visible:ring-primary/30"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-warning-soft text-foreground-muted">
        <Icon aria-hidden="true" size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{label}</span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
          {detail}
        </span>
      </span>
      <span className="text-lg font-bold tabular-nums">{count}</span>
      <ArrowRight
        aria-hidden="true"
        className="text-muted-foreground transition-transform group-hover:translate-x-0.5"
        size={15}
      />
    </Link>
  );
}

function QueueLink({
  href,
  label,
  count,
}: {
  href: string;
  label: string;
  count: number;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm hover:bg-background focus-visible:ring-3 focus-visible:ring-primary/30"
    >
      <span className="min-w-0 flex-1 font-medium">{label}</span>
      <span className="font-semibold tabular-nums text-foreground-muted">
        {count}
      </span>
      <ArrowRight
        aria-hidden="true"
        className="text-muted-foreground transition-transform group-hover:translate-x-0.5"
        size={14}
      />
    </Link>
  );
}

function QuickLink({
  href,
  icon: Icon,
  label,
}: {
  href: string;
  icon: typeof Search;
  label: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center gap-3 rounded-lg px-2 py-2.5 text-sm font-medium hover:bg-background focus-visible:ring-3 focus-visible:ring-primary/30"
    >
      <Icon
        aria-hidden="true"
        className="text-muted-foreground group-hover:text-primary"
        size={17}
      />
      <span className="flex-1">{label}</span>
      <ArrowRight
        aria-hidden="true"
        className="text-muted-foreground transition-transform group-hover:translate-x-0.5"
        size={14}
      />
    </Link>
  );
}
