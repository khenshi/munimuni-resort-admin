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
  Input,
  PageHeader,
  StatusBadge,
  statusTone,
} from "@/components/ui";

import {
  useCallback,
  useEffect,
  useRef,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { useUnitDeactivationRefresh } from "@/lib/accommodations/unit-deactivation-refresh";
import { ApiRequestError } from "@/lib/api";
import { useAuth } from "@/components/auth/auth-provider";
import { createBookingViewCache } from "@/lib/bookings/booking-view-cache";
import type {
  UnifiedBookingItem,
  UnifiedBookingSourceFilter,
  UnifiedBookingStatus,
} from "@/lib/bookings/types";
import { getStaffBookingPaymentRequest } from "@/lib/booking-payments/booking-payments-api";
import type { StaffBookingPaymentRequest } from "@/lib/booking-payments/types";
import { getReservation } from "@/lib/reservations/reservations-api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import type {
  ReservationChangeStatus,
  ReservationType,
  StaffReservation,
} from "@/lib/reservations/types";
import { ReservationActions } from "./reservation-actions";
import { ReservationOccupants } from "./reservation-occupants";
import { StayOperations } from "./stay-operations";
import { CreateBookingButton } from "./create-booking-dialog";
import { WalkInPaymentEvidence } from "./walk-in-payment-evidence";
import { ReservationPaymentProofs } from "./reservation-payment-proofs";
import { usePendingPaymentReceipts } from "./use-pending-payment-receipts";
import { ReservationRevisionHistory } from "./reservation-revision-history";
import { BookingPaymentReviewDialog } from "@/app/(dashboard)/payments/components/booking-payment-review-view";
import { PricingBreakdownList } from "@/components/booking/pricing-breakdown";

type StatusFilter = "" | UnifiedBookingStatus;
type TypeFilter = "" | ReservationType;
type SourceFilter = UnifiedBookingSourceFilter;
type ViewMode = "list" | "calendar";
type QueueFilter =
  | ""
  | "arrivals"
  | "departures"
  | "incomplete-guests"
  | "assignment"
  | "balance";

const queueLabels: Record<Exclude<QueueFilter, "">, string> = {
  arrivals: "Arrivals today",
  departures: "Departures today",
  "incomplete-guests": "Incomplete guest registrations",
  assignment: "Pending booking reviews",
  balance: "Outstanding balances",
};
const statusLabels: Record<UnifiedBookingStatus, string> = {
  PENDING: "Pending review",
  REJECTED: "Rejected",
  CONFIRMED: "Confirmed",
  CHECKED_IN: "Checked in",
  CHECKED_OUT: "Checked out",
  CANCELLED: "Cancelled",
};
const changeStatusLabels: Record<ReservationChangeStatus, string> = {
  NONE: "No active change",
  PENDING_REVIEW: "Pending review",
  AWAITING_CONTACT: "Awaiting guest contact",
};
const extraPricingLabels = {
  FLAT: "Flat",
  PER_GUEST: "Per guest",
  PER_NIGHT: "Per night",
  PER_QUANTITY: "Per quantity",
} as const;
const calendarWeekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function formatCalendarDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function monthBounds(month: Date): { from: string; to: string } {
  const year = month.getUTCFullYear();
  const monthIndex = month.getUTCMonth();
  return {
    from: formatCalendarDate(new Date(Date.UTC(year, monthIndex, 1))),
    to: formatCalendarDate(new Date(Date.UTC(year, monthIndex + 1, 0))),
  };
}

function moveMonth(month: Date, amount: number): Date {
  return new Date(
    Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + amount, 1),
  );
}

function calendarDays(month: Date): Array<string | null> {
  const year = month.getUTCFullYear();
  const monthIndex = month.getUTCMonth();
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return [
    ...Array<string | null>(firstDay.getUTCDay()).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) =>
      formatCalendarDate(new Date(Date.UTC(year, monthIndex, index + 1))),
    ),
  ];
}

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Bookings could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to view bookings.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The reservation service is temporarily unavailable.";
  return error.message;
}
function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}
function date(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "Asia/Manila",
  }).format(new Date(`${value}T00:00:00+08:00`));
}
function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}
function guestName(reservation: StaffReservation): string {
  return (
    [reservation.contact.firstName, reservation.contact.lastName]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(" ") || "—"
  );
}
function bookingGuestName(item: UnifiedBookingItem): string {
  return (
    [item.contact.firstName, item.contact.lastName]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(" ") || "—"
  );
}
export function BookingsView() {
  const { user } = useAuth();
  const canReviewPayments = hasPermission(user, permissions.paymentsReview);
  const { refresh: refreshReceipts, statusFor: receiptStatusFor } =
    usePendingPaymentReceipts(canReviewPayments);
  const searchParams = useSearchParams();
  const requestedQueue = searchParams.get("queue") as QueueFilter | null;
  const notificationReservationId = searchParams.get("reservationId");
  const notificationBookingPaymentRequestId = searchParams.get(
    "bookingPaymentRequestId",
  );
  const initialQueue =
    requestedQueue && requestedQueue in queueLabels ? requestedQueue : "";
  const initialSearch = searchParams.get("search")?.trim() ?? "";
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [items, setItems] = useState<UnifiedBookingItem[]>([]);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState<StatusFilter>("");
  const [source, setSource] = useState<SourceFilter>("ALL");
  const [type, setType] = useState<TypeFilter>("");
  const [queue, setQueue] = useState<QueueFilter>(initialQueue);
  const [from, setFrom] = useState(initialQueue === "arrivals" ? today : "");
  const [to, setTo] = useState(initialQueue === "arrivals" ? today : "");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(`${today}T00:00:00.000Z`),
  );
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selectedReservation, setSelectedReservation] =
    useState<StaffReservation | null>(null);
  const [selectedPaymentRequest, setSelectedPaymentRequest] =
    useState<StaffBookingPaymentRequest | null>(null);
  const [loadingDetails, setLoadingDetails] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewCache] = useState(createBookingViewCache);
  const requestSequence = useRef(0);
  const filterScope = useRef("");
  const calendarRange = monthBounds(calendarMonth);
  const queueSource =
    queue === "assignment"
      ? "BOOKING_PAYMENT_REQUEST"
      : ["incomplete-guests", "balance"].includes(queue)
        ? "RESERVATION"
        : undefined;
  const requestedSource = source !== "ALL" ? source : queueSource;
  const calendarQuery = useMemo(
    () => ({
      search: search || undefined,
      source: requestedSource,
      status: status || (queue === "assignment" ? "PENDING" : undefined),
      type: type || undefined,
      from: from && from > calendarRange.from ? from : calendarRange.from,
      to: to && to < calendarRange.to ? to : calendarRange.to,
      page: 1,
      limit: 100,
    }),
    [
      search,
      requestedSource,
      status,
      queue,
      type,
      from,
      to,
      calendarRange.from,
      calendarRange.to,
    ],
  );
  const load = useCallback(
    async (force = false) => {
      if (force) {
        viewCache.clear();
        void refreshReceipts();
      }
      const request = ++requestSequence.current;
      const scope = JSON.stringify([
        search,
        source,
        status,
        type,
        queue,
        from,
        to,
      ]);
      if (filterScope.current !== scope) {
        setItems([]);
        filterScope.current = scope;
      }

      setLoading(true);
      setError(null);
      try {
        if (from && to && from > to)
          throw new ApiRequestError({
            status: 400,
            message: "End date must be on or after start date.",
          });
        const derivedQueue = Boolean(queue && queue !== "arrivals");
        const calendarRange = monthBounds(calendarMonth);
        const isCalendarView = viewMode === "calendar";
        const query = {
          search: search || undefined,
          source: requestedSource,
          status: status || (queue === "assignment" ? "PENDING" : undefined),
          type: type || undefined,
          from: isCalendarView
            ? from && from > calendarRange.from
              ? from
              : calendarRange.from
            : from || undefined,
          to: isCalendarView
            ? to && to < calendarRange.to
              ? to
              : calendarRange.to
            : to || undefined,
          page: derivedQueue || isCalendarView ? 1 : page,
          limit: derivedQueue || isCalendarView ? 100 : pageSize,
        };
        const cached = viewCache.peek(query, derivedQueue || isCalendarView);
        if (cached) setLoading(false);
        const result =
          isCalendarView && query.from && query.to && query.from > query.to
            ? {
                data: [],
                pagination: { page: 1, limit: 100, total: 0, totalPages: 0 },
              }
            : (cached ??
              (await viewCache.read(query, derivedQueue || isCalendarView)));
        if (request !== requestSequence.current) return;
        let filtered = result.data.filter((item) => {
          if (queue === "arrivals")
            return (
              item.source === "RESERVATION" && item.stay.startDate === today
            );
          if (queue === "departures")
            return item.source === "RESERVATION" && item.stay.endDate === today;
          if (queue === "assignment")
            return (
              item.source === "BOOKING_PAYMENT_REQUEST" &&
              item.status === "PENDING"
            );
          if (queue === "balance")
            return (
              item.source === "RESERVATION" &&
              item.balanceDue !== null &&
              Number(item.balanceDue) > 0
            );
          return true;
        });
        if (queue === "incomplete-guests") {
          const reservations = result.data.filter(
            (item) => item.source === "RESERVATION" && item.reservationId,
          );
          const details = await Promise.all(
            reservations.map(async (item) => {
              try {
                return await getReservation(item.reservationId!);
              } catch {
                return null;
              }
            }),
          );
          const incompleteIds = new Set(
            details
              .filter(
                (item): item is StaffReservation =>
                  item !== null && !item.occupantRegistration.complete,
              )
              .map((item) => item.id),
          );
          if (request !== requestSequence.current) return;
          filtered = filtered.filter(
            (item) =>
              item.reservationId && incompleteIds.has(item.reservationId),
          );
        }
        setItems(
          derivedQueue && !isCalendarView
            ? filtered.slice((page - 1) * pageSize, page * pageSize)
            : filtered,
        );
        setTotal(derivedQueue ? filtered.length : result.pagination.total);
        setTotalPages(
          isCalendarView
            ? 1
            : derivedQueue
              ? Math.ceil(filtered.length / pageSize)
              : result.pagination.totalPages,
        );
      } catch (caught) {
        if (request === requestSequence.current) setError(errorMessage(caught));
      } finally {
        if (request === requestSequence.current) setLoading(false);
      }
    },
    [
      calendarMonth,
      from,
      page,
      pageSize,
      queue,
      search,
      source,
      status,
      today,
      to,
      type,
      viewMode,
      viewCache,
      requestedSource,
      refreshReceipts,
    ],
  );
  useEffect(() => {
    const sequence = requestSequence;
    void load();
    return () => {
      sequence.current++;
    };
  }, [load]);
  useEffect(() => {
    if (!notificationReservationId && !notificationBookingPaymentRequestId)
      return;
    const id =
      notificationReservationId ?? notificationBookingPaymentRequestId ?? "";
    let active = true;
    setLoadingDetails(id);
    const loadNotification = notificationReservationId
      ? getReservation(notificationReservationId).then((reservation) => {
          if (active) setSelectedReservation(reservation);
        })
      : getStaffBookingPaymentRequest(
          notificationBookingPaymentRequestId!,
        ).then((request) => {
          if (active) setSelectedPaymentRequest(request);
        });
    void loadNotification
      .catch((caught) => {
        if (active) setError(errorMessage(caught));
      })
      .finally(() => {
        if (active) setLoadingDetails(null);
      });
    return () => {
      active = false;
    };
  }, [notificationBookingPaymentRequestId, notificationReservationId]);
  useEffect(() => {
    if (
      viewMode !== "list" ||
      loading ||
      error ||
      calendarQuery.from > calendarQuery.to
    )
      return;
    const timer = window.setTimeout(() => {
      void viewCache.read(calendarQuery, true).catch(() => undefined);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [calendarQuery, viewMode, loading, error, viewCache]);
  const refreshUnitAssignments = useCallback(() => {
    void load(true);
    if (selectedReservation) {
      void getReservation(selectedReservation.id)
        .then(setSelectedReservation)
        .catch(() => setSelectedReservation(null));
    }
    if (selectedPaymentRequest) {
      void getStaffBookingPaymentRequest(selectedPaymentRequest.id)
        .then(setSelectedPaymentRequest)
        .catch(() => setSelectedPaymentRequest(null));
    }
  }, [load, selectedPaymentRequest, selectedReservation]);
  useUnitDeactivationRefresh(refreshUnitAssignments);

  function applySearch(event: FormEvent) {
    event.preventDefault();
    const nextSearch = searchInput.trim();
    viewCache.clear();
    setPage(1);
    setSearch(nextSearch);
    if (page === 1 && nextSearch === search) void load();
  }
  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setStatus("");
    setSource("ALL");
    setType("");
    setQueue("");
    setFrom("");
    setTo("");
    setPage(1);
  }
  async function openDetails(item: UnifiedBookingItem) {
    setLoadingDetails(item.key);
    setError(null);
    try {
      if (item.source === "RESERVATION" && item.reservationId) {
        setSelectedPaymentRequest(null);
        setSelectedReservation(await getReservation(item.reservationId));
      } else if (
        item.source === "BOOKING_PAYMENT_REQUEST" &&
        item.bookingPaymentRequestId
      ) {
        setSelectedReservation(null);
        setSelectedPaymentRequest(
          await getStaffBookingPaymentRequest(item.bookingPaymentRequestId),
        );
      }
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoadingDetails(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Bookings"
        description="Review reservations and unapproved booking-payment requests in one queue."
      >
        <CreateBookingButton
          onCreated={(booking) => {
            setSelectedPaymentRequest(null);
            setSelectedReservation(booking);
            void load(true);
          }}
        />
      </PageHeader>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Reservation view"
          className="flex w-fit flex-wrap gap-1 rounded-[10px] border border-border bg-background p-1"
        >
          <button
            type="button"
            className={`rounded-lg px-3.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${viewMode === "list" ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            aria-pressed={viewMode === "list"}
            onClick={() => setViewMode("list")}
          >
            List view
          </button>
          <button
            type="button"
            className={`rounded-lg px-3.5 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${viewMode === "calendar" ? "bg-surface text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            aria-pressed={viewMode === "calendar"}
            onClick={() => setViewMode("calendar")}
          >
            Calendar view
          </button>
        </div>
        {viewMode === "calendar" && (
          <div className="flex flex-wrap items-center gap-3">
            <div
              role="group"
              aria-label="Calendar month navigation"
              className="flex items-center gap-1 rounded-[10px] border border-border bg-surface p-1"
            >
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() =>
                  setCalendarMonth((month) => moveMonth(month, -1))
                }
                aria-label="Previous month"
                title="Previous month"
                className="h-9 w-9 justify-center !p-0"
              >
                <ChevronLeft aria-hidden="true" size={18} />
              </Button>
              <p
                className="min-w-40 px-2 text-center text-base font-semibold"
                aria-live="polite"
              >
                {new Intl.DateTimeFormat("en-PH", {
                  month: "long",
                  year: "numeric",
                  timeZone: "Asia/Manila",
                }).format(calendarMonth)}
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => setCalendarMonth((month) => moveMonth(month, 1))}
                aria-label="Next month"
                title="Next month"
                className="h-9 w-9 justify-center !p-0"
              >
                <ChevronRight aria-hidden="true" size={18} />
              </Button>
            </div>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setCalendarMonth(new Date(`${today.slice(0, 7)}-01T00:00:00Z`));
              }}
            >
              This month
            </Button>
          </div>
        )}
      </div>
      <Card className="mb-4">
        {queue && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-primary-soft px-3 py-2 text-sm">
            <span className="font-semibold text-primary">
              Queue: {queueLabels[queue as Exclude<QueueFilter, "">]}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={clearFilters}
            >
              Clear queue
            </Button>
          </div>
        )}
        <form className="space-y-3" onSubmit={applySearch}>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
            <Input
              autoFocus={searchParams.get("action") === "search"}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Reference, package, or guest"
              aria-label="Search reservations"
              maxLength={100}
              className="xl:col-span-2"
            />
            <select
              value={status}
              onChange={(e) => {
                setPage(1);
                setStatus(e.target.value as StatusFilter);
              }}
              aria-label="Filter by status"
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">All statuses</option>
              {Object.entries(statusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              value={source}
              onChange={(e) => {
                setPage(1);
                setSource(e.target.value as SourceFilter);
              }}
              aria-label="Filter by source"
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="ALL">All sources</option>
              <option value="RESERVATION">Reservations</option>
              <option value="BOOKING_PAYMENT_REQUEST">
                Booking payment requests
              </option>
            </select>
            <select
              value={type}
              onChange={(e) => {
                setPage(1);
                setType(e.target.value as TypeFilter);
              }}
              aria-label="Filter by booking type"
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">All booking types</option>
              <option value="DAY_TOUR">Day tour</option>
              <option value="OVERNIGHT">Overnight</option>
            </select>
            <Button type="submit" variant="primary" className="justify-center">
              Search
            </Button>
          </div>
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <Input
              value={from}
              onChange={(e) => {
                setPage(1);
                setFrom(e.target.value);
              }}
              type="date"
              aria-label="Start date from"
            />
            <Input
              value={to}
              min={from || undefined}
              onChange={(e) => {
                setPage(1);
                setTo(e.target.value);
              }}
              type="date"
              aria-label="Start date to"
            />
            <Button type="button" variant="ghost" onClick={clearFilters}>
              Clear filters
            </Button>
          </div>
        </form>
      </Card>
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => void load(true)}>
            Retry
          </Button>
        </div>
      )}
      <Card>
        {loading && viewMode === "list" ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading bookings&hellip;
          </p>
        ) : viewMode === "calendar" ? (
          <BookingsCalendar
            month={calendarMonth}
            today={today}
            bookings={items}
            total={total}
            updating={loading}
            loadingDetails={loadingDetails}
            canReviewPayments={canReviewPayments}
            onOpenDetails={openDetails}
          />
        ) : items.length === 0 ? (
          <EmptyState
            title="No bookings found"
            description={
              search ||
              status ||
              source !== "ALL" ||
              type ||
              queue ||
              from ||
              to
                ? "No bookings match the current filters."
                : "Reservations and customer booking requests will appear here."
            }
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Bookings"
                columns={[
                  { width: 210 },
                  { width: 160 },
                  { width: 200 },
                  { width: 140 },
                  { width: 180 },
                  { width: 150 },
                  { width: 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Booking</TableHead>
                    <TableHead>Guest Name</TableHead>
                    <TableHead>Booked item</TableHead>
                    <TableHead>Stay</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead numeric>Payment</TableHead>
                    <TableHead sticky>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.key}>
                      <TableCell>
                        <p className="font-semibold">
                          <span className="[overflow-wrap:anywhere]">
                            {item.reference}
                          </span>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.source === "RESERVATION"
                            ? "Reservation"
                            : "Booking payment request"}
                        </p>
                      </TableCell>
                      <TableCell className="font-medium">
                        <TruncatedText>{bookingGuestName(item)}</TruncatedText>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <TruncatedText>
                            {item.contact.email ?? "No email"}
                          </TruncatedText>
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold">
                          <TruncatedText>{item.package.name}</TruncatedText>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <TruncatedText>
                            {item.package.type === "DAY_TOUR"
                              ? "Day tour"
                              : "Overnight"}
                          </TruncatedText>
                        </p>
                      </TableCell>
                      <TableCell>
                        <p>{date(item.stay.startDate)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.package.type === "OVERNIGHT"
                            ? `Checkout ${date(item.stay.endDate)}`
                            : "Day tour"}
                        </p>
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={statusTone(item.status)}>
                          {statusLabels[item.status]}
                        </StatusBadge>
                        <p className="mt-2 text-xs text-muted-foreground">
                          {item.source === "RESERVATION"
                            ? "Verified reservation"
                            : item.inventoryHeld
                              ? "Inventory held"
                              : "No inventory hold"}
                        </p>
                      </TableCell>
                      <TableCell numeric>
                        {item.paymentSummary ? (
                          <>
                            <p className="font-medium">
                              {money(item.paymentSummary.balanceDue)} due
                            </p>
                            <p
                              className={`mt-1 truncate text-xs ${receiptStatusFor(item.reservationId) ? "text-warning" : "capitalize text-muted-foreground"}`}
                              title={
                                receiptStatusFor(item.reservationId) ??
                                undefined
                              }
                            >
                              {receiptStatusFor(item.reservationId) ??
                                item.paymentSummary.state
                                  .replaceAll("_", " ")
                                  .toLowerCase()}
                            </p>
                          </>
                        ) : (
                          <>
                            <p className="font-medium">
                              {money(
                                item.submittedAmount ??
                                  item.requiredInitialAmount,
                              )}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              {item.submittedAmount
                                ? "Submitted"
                                : "Initial amount"}
                            </p>
                          </>
                        )}
                      </TableCell>
                      <TableCell sticky>
                        <ActionPill>
                          {item.source === "BOOKING_PAYMENT_REQUEST" &&
                          !canReviewPayments ? (
                            <span className="text-xs text-muted-foreground">
                              Review permission required
                            </span>
                          ) : (
                            <ActionButton
                              action="view"
                              size="sm"
                              className="justify-center"
                              loading={loadingDetails === item.key}
                              onClick={() => void openDetails(item)}
                            >
                              View
                            </ActionButton>
                          )}
                        </ActionPill>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
        {viewMode === "list" && !loading && !error && (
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
      {selectedReservation && (
        <ReservationDialog
          reservation={selectedReservation}
          onClose={() => setSelectedReservation(null)}
          onUpdated={(reservation) => {
            setSelectedReservation(reservation);
            void load(true);
          }}
        />
      )}
      {selectedPaymentRequest && (
        <BookingPaymentReviewDialog
          request={selectedPaymentRequest}
          onClose={() => setSelectedPaymentRequest(null)}
          onChanged={(request) => {
            setSelectedPaymentRequest(request);
            void load(true);
          }}
        />
      )}
    </div>
  );
}

function BookingsCalendar({
  month,
  today,
  bookings,
  total,
  loadingDetails,
  updating,
  canReviewPayments,
  onOpenDetails,
}: {
  month: Date;
  today: string;
  bookings: UnifiedBookingItem[];
  total: number;
  loadingDetails: string | null;
  updating: boolean;
  canReviewPayments: boolean;
  onOpenDetails: (booking: UnifiedBookingItem) => Promise<void>;
}) {
  const days = calendarDays(month);
  const monthLabel = new Intl.DateTimeFormat("en-PH", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Manila",
  }).format(month);

  return (
    <div>
      <div className="overflow-x-auto">
        <div className="min-w-[700px]">
          <div className="grid grid-cols-7 border-b border-border-soft text-center text-xs font-semibold text-muted-foreground">
            {calendarWeekdays.map((weekday) => (
              <div key={weekday} className="px-1 py-3">
                {weekday}
              </div>
            ))}
          </div>
          <div
            className="grid grid-cols-7"
            aria-label={`${monthLabel} bookings`}
          >
            {days.map((day, index) => {
              if (!day) {
                return (
                  <div
                    key={`empty-${index}`}
                    aria-hidden="true"
                    className={`min-h-32 border-b border-r border-border-soft bg-background/40 ${
                      index % 7 === 6 ? "border-r-0" : ""
                    }`}
                  />
                );
              }
              const dayBookings = bookings.filter(
                (booking) =>
                  booking.stay.startDate <= day && booking.stay.endDate >= day,
              );
              return (
                <section
                  key={day}
                  aria-label={`${date(day)}: ${dayBookings.length} ${dayBookings.length === 1 ? "booking" : "bookings"}`}
                  className={`min-h-32 border-b border-r border-border-soft p-1.5 sm:p-2 ${
                    index % 7 === 6 ? "border-r-0" : ""
                  }`}
                >
                  <p
                    className={`mb-1 text-xs font-semibold ${
                      day === today
                        ? "inline-flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    {Number(day.slice(-2))}
                  </p>
                  <div className="space-y-1">
                    {dayBookings.map((booking) => {
                      const isStart = booking.stay.startDate === day;
                      const isEnd = booking.stay.endDate === day;
                      const scheduleLabel =
                        booking.package.type === "DAY_TOUR"
                          ? "Day tour"
                          : isStart
                            ? "Check-in"
                            : isEnd
                              ? "Check-out"
                              : "Ongoing";
                      return (
                        <button
                          key={booking.key}
                          type="button"
                          onClick={() => void onOpenDetails(booking)}
                          disabled={
                            loadingDetails === booking.key ||
                            (booking.source === "BOOKING_PAYMENT_REQUEST" &&
                              !canReviewPayments)
                          }
                          aria-busy={loadingDetails === booking.key}
                          className={`block w-full rounded-md px-1.5 py-1 text-left text-[11px] leading-4 text-foreground outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-60 ${booking.source === "RESERVATION" ? "bg-primary-soft hover:bg-primary/15" : "bg-warning-soft hover:bg-warning/15"}`}
                          title={
                            booking.source === "BOOKING_PAYMENT_REQUEST" &&
                            !canReviewPayments
                              ? "Payment review permission required"
                              : `${booking.reference}: ${booking.package.name} (${scheduleLabel})`
                          }
                        >
                          <span className="block truncate font-semibold">
                            {booking.reference}
                          </span>
                          <span className="block truncate text-foreground-muted">
                            {scheduleLabel} · {bookingGuestName(booking)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 pt-4 text-sm text-muted-foreground">
        {updating ? (
          <p role="status">Updating calendar…</p>
        ) : (
          <p>
            {total} {total === 1 ? "booking" : "bookings"} in {monthLabel}
          </p>
        )}
        {!updating && total > bookings.length && (
          <p>
            Showing the first {bookings.length} bookings. Refine the filters to
            narrow the calendar.
          </p>
        )}
      </div>
    </div>
  );
}

export function ReservationDialog({
  reservation,
  onClose,
  onUpdated,
}: {
  reservation: StaffReservation;
  onClose: () => void;
  onUpdated: (reservation: StaffReservation) => void;
}) {
  const [readinessRefreshKey, setReadinessRefreshKey] = useState(0);
  const [reviewingPayment, setReviewingPayment] = useState(false);
  function handleUpdated(updated: StaffReservation) {
    setReadinessRefreshKey((current) => current + 1);
    onUpdated(updated);
  }
  return (
    <Dialog
      title={`Reservation ${reservation.bookingReference}`}
      size="2xl"
      onClose={() => {
        if (!reviewingPayment) onClose();
      }}
      description={
        <>
          <span className="font-medium text-foreground">
            {reservation.contact.firstName} {reservation.contact.lastName}
          </span>
          <StatusBadge tone={statusTone(reservation.status)}>
            {statusLabels[reservation.status]}
          </StatusBadge>
          {reservation.bookingType === "WALK_IN" && (
            <StatusBadge tone="neutral">Walk-in</StatusBadge>
          )}
          <span>
            {reservation.package.type === "OVERNIGHT"
              ? `${date(reservation.stay.startDate)} – ${date(reservation.stay.endDate)}`
              : date(reservation.stay.startDate)}
          </span>
          <span aria-hidden="true" className="text-border">
            |
          </span>
          <span>
            <span className="text-foreground-muted">Balance</span>{" "}
            <span className="font-semibold tabular-nums text-foreground">
              {money(reservation.paymentSummary.balanceDue)}
            </span>
          </span>
        </>
      }
    >
      {reservation.status === "CANCELLED" && (
        <div className="mb-5 rounded-lg border border-status-neutral-border bg-status-neutral-soft px-4 py-3 text-sm">
          <p className="font-semibold text-status-neutral">
            Reservation cancelled
          </p>
          <p className="mt-1 text-foreground-muted">
            This booking was closed and no longer consumes availability.
          </p>
        </div>
      )}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(400px,0.9fr)]">
        <div className="order-2 min-w-0 lg:order-1">
          <Details
            title="Booking"
            rows={[
              ["Status", statusLabels[reservation.status]],
              ["Booking version", String(reservation.bookingVersion)],
              ["Change status", changeStatusLabels[reservation.changeStatus]],
              ["Package", reservation.package.name],
              ["Arrival", date(reservation.stay.startDate)],
              [
                reservation.package.type === "OVERNIGHT"
                  ? "Checkout"
                  : "Booking type",
                reservation.package.type === "OVERNIGHT"
                  ? date(reservation.stay.endDate)
                  : "Day tour",
              ],
              ["Guests", String(reservation.stay.guestCount)],
              [
                "Guest list",
                `${reservation.occupantRegistration.registeredCount} of ${reservation.occupantRegistration.expectedCount} registered`,
              ],
            ]}
          />
          <Details
            title="Contact"
            rows={[
              ["Name", guestName(reservation)],
              ["Phone", reservation.contact.phone],
              ["Email", reservation.contact.email ?? "—"],
              ["Special requests", reservation.specialRequests ?? "None"],
            ]}
          />
          <ReservationRevisionHistory reservationId={reservation.id} />
          <section className="mt-6 border-t border-border-soft pt-5">
            <h3 className="text-sm font-semibold">Saved booking extras</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              These historical values were saved with the reservation and do not
              change when the live Extras catalog is edited.
            </p>
            {reservation.extras.length === 0 ? (
              <p className="mt-3 text-sm text-foreground-muted">
                No extras were selected.
              </p>
            ) : (
              <div className="mt-3 min-w-0">
                <Table
                  label="Reservations details"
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
                    {reservation.extras.map((extra) => (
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
          </section>
          <Details
            title="Saved effective schedule"
            rows={[
              [
                "Check-in",
                `${dateTime(reservation.schedule.scheduledCheckInAt)} (${reservation.schedule.checkInTime})`,
              ],
              [
                "Check-out",
                `${dateTime(reservation.schedule.scheduledCheckOutAt)} (${reservation.schedule.checkOutTime})`,
              ],
              ["Timezone", reservation.schedule.timezone],
            ]}
          />
          <Details
            title="Deposit and balance"
            rows={[
              ["Reservation total", money(reservation.pricing.totalAmount)],
              ["Package subtotal", money(reservation.pricing.packageSubtotal)],
              [
                "Entrance subtotal",
                money(reservation.pricing.entranceSubtotal),
              ],
              ["Extras subtotal", money(reservation.pricing.extrasSubtotal)],
              ["Balance due", money(reservation.paymentSummary.balanceDue)],
              [
                `Required deposit (${reservation.deposit.percentage}%)`,
                money(reservation.deposit.requiredAmount),
              ],
              [
                "Deposit",
                <StatusBadge
                  key="deposit"
                  tone={reservation.deposit.satisfied ? "success" : "warning"}
                >
                  {reservation.deposit.satisfied ? "Satisfied" : "Outstanding"}
                </StatusBadge>,
              ],
              [
                "Payment",
                <StatusBadge
                  key="payment"
                  tone={statusTone(reservation.paymentSummary.state)}
                >
                  {reservation.paymentSummary.state.replaceAll("_", " ")}
                </StatusBadge>,
              ],
            ]}
          />
          <ReservationPaymentProofs
            key={reservation.id}
            reservationId={reservation.id}
            onUpdated={handleUpdated}
            onBusyChange={setReviewingPayment}
          />
          <VoucherPricingEvidence pricing={reservation.pricing} />
          <PricingBreakdownList
            breakdown={reservation.pricing.breakdown}
            title="Saved server pricing breakdown"
          />
          {reservation.bookingType === "WALK_IN" && (
            <WalkInPaymentEvidence reservationId={reservation.id} />
          )}
          {reservation.package.accommodationRequirements.length > 0 && (
            <section className="mt-6 border-t border-border-soft pt-5">
              <h3 className="text-sm font-semibold">Physical units</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Required:{" "}
                {reservation.package.accommodationRequirements
                  .map(
                    (requirement) =>
                      `${requirement.quantity}× ${requirement.accommodationTypeName}`,
                  )
                  .join(", ")}
              </p>
              {reservation.unitAssignments.length ? (
                <ul className="mt-3 space-y-2">
                  {reservation.unitAssignments.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg bg-background px-3 py-2 text-sm"
                    >
                      <b>{item.unit.code}</b> · {item.unit.name} ·{" "}
                      {item.accommodationType.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  No physical units are assigned.
                </p>
              )}
            </section>
          )}
        </div>
        <aside className="order-1 min-w-0 [&>section:first-child]:mt-0 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0 lg:order-2 lg:sticky lg:top-0 lg:self-start lg:border-l lg:border-border-soft lg:pl-6">
          <ReservationOccupants
            reservation={reservation}
            onReservationUpdated={handleUpdated}
          />
          <StayOperations
            reservation={reservation}
            onUpdated={handleUpdated}
            refreshKey={readinessRefreshKey}
          />
          <ReservationActions
            reservation={reservation}
            onUpdated={handleUpdated}
          />
        </aside>
      </div>
    </Dialog>
  );
}

function Details({
  title,
  rows,
}: {
  title: string;
  rows: Array<[string, ReactNode]>;
}) {
  return (
    <section className="mt-6 first:mt-0 first:border-0 border-t border-border-soft pt-5 first:pt-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold text-muted-foreground">
              {label}
            </dt>
            <dd className="mt-1 break-words text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
