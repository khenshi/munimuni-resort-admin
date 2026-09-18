"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  PageHeader,
  StatusBadge,
  statusTone,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  getReservation,
  listReservations,
} from "@/lib/reservations/reservations-api";
import type {
  ReservationStatus,
  ReservationType,
  StaffReservation,
} from "@/lib/reservations/types";
import { AddReservationDialog } from "./add-reservation-dialog";
import { ReservationActions } from "./reservation-actions";
import { ReservationOccupants } from "./reservation-occupants";

type StatusFilter = "" | ReservationStatus;
type TypeFilter = "" | ReservationType;
type QueueFilter =
  | ""
  | "arrivals"
  | "departures"
  | "expiring"
  | "incomplete-guests"
  | "assignment"
  | "balance";

const queueLabels: Record<Exclude<QueueFilter, "">, string> = {
  arrivals: "Arrivals today",
  departures: "Departures today",
  expiring: "Pending reservations expiring soon",
  "incomplete-guests": "Incomplete guest registrations",
  assignment: "Awaiting unit assignment",
  balance: "Outstanding balances",
};
const statusLabels: Record<ReservationStatus, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Reservations could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to view reservations.";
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
function requiredUnits(reservation: StaffReservation): number {
  return reservation.package.accommodationRequirements.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
}
function needsAssignment(reservation: StaffReservation): boolean {
  return (
    reservation.status === "PENDING" &&
    reservation.deposit.satisfied &&
    reservation.package.accommodationRequirements.length > 0 &&
    reservation.unitAssignments.length < requiredUnits(reservation)
  );
}

export function BookingsView() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const requestedQueue = searchParams.get("queue") as QueueFilter | null;
  const initialQueue =
    requestedQueue && requestedQueue in queueLabels ? requestedQueue : "";
  const initialSearch = searchParams.get("search")?.trim() ?? "";
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [items, setItems] = useState<StaffReservation[]>([]);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState<StatusFilter>("");
  const [type, setType] = useState<TypeFilter>("");
  const [queue, setQueue] = useState<QueueFilter>(initialQueue);
  const [from, setFrom] = useState(initialQueue === "arrivals" ? today : "");
  const [to, setTo] = useState(initialQueue === "arrivals" ? today : "");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [selected, setSelected] = useState<StaffReservation | null>(null);
  const [adding, setAdding] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const canCreate = hasPermission(user, permissions.reservationsCreate);

  useEffect(() => {
    if (searchParams.get("action") === "create" && canCreate) setAdding(true);
  }, [canCreate, searchParams]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const derivedQueue = Boolean(queue && queue !== "arrivals");
      const result = await listReservations({
        search: search || undefined,
        status:
          status ||
          (queue === "expiring" || queue === "assignment"
            ? "PENDING"
            : undefined),
        type: type || undefined,
        from: from || undefined,
        to: to || undefined,
        page: derivedQueue ? 1 : page,
        limit: derivedQueue ? 100 : 20,
      });
      const now = Date.now();
      const filtered = result.data.filter((item) => {
        if (queue === "departures") return item.stay.endDate === today;
        if (queue === "expiring") {
          const deadline = Date.parse(item.deposit.paymentDeadline);
          return (
            !item.deposit.satisfied &&
            deadline >= now &&
            deadline <= now + 48 * 60 * 60 * 1000
          );
        }
        if (queue === "incomplete-guests") {
          return (
            ["PENDING", "CONFIRMED"].includes(item.status) &&
            !item.occupantRegistration.complete
          );
        }
        if (queue === "assignment") return needsAssignment(item);
        if (queue === "balance") {
          return (
            ["PENDING", "CONFIRMED"].includes(item.status) &&
            Number(item.paymentSummary.balanceDue) > 0
          );
        }
        return true;
      });
      setItems(filtered);
      setTotal(derivedQueue ? filtered.length : result.pagination.total);
      setTotalPages(derivedQueue ? 1 : result.pagination.totalPages);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [from, page, queue, search, status, today, to, type]);
  useEffect(() => {
    void load();
  }, [load]);

  function applySearch(event: FormEvent) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }
  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setStatus("");
    setType("");
    setQueue("");
    setFrom("");
    setTo("");
    setPage(1);
  }
  async function openDetails(reservation: StaffReservation) {
    setLoadingDetails(reservation.id);
    setError(null);
    try {
      setSelected(await getReservation(reservation.id));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoadingDetails(null);
    }
  }

  return (
    <div>
      <PageHeader title="Reservations">
        {canCreate && (
          <Button onClick={() => setAdding(true)}>Add reservation</Button>
        )}
      </PageHeader>
      <p className="mb-5 text-sm text-muted-foreground">
        Review booking status, deposit deadlines, guest-list progress, and
        physical-unit assignment outcomes.
      </p>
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
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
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
            <Button
              type="submit"
              variant="secondary"
              className="justify-center"
            >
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
            Loading reservations&hellip;
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No reservations found"
            description={
              search || status || type || queue || from || to
                ? "No reservations match the current filters."
                : "Reservations created through the connected booking service will appear here."
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-280 border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="px-3 py-3 font-semibold">Guest / booking</th>
                    <th className="px-3 py-3 font-semibold">Booked item</th>
                    <th className="px-3 py-3 font-semibold">Stay</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 font-semibold">Deposit</th>
                    <th className="px-3 py-3 font-semibold">Balance</th>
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
                      <td className="px-3 py-4">
                        <p className="font-semibold">
                          {item.contact.firstName} {item.contact.lastName}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.bookingReference}
                        </p>
                      </td>
                      <td className="max-w-64 px-3 py-4">
                        <p className="font-semibold">{item.package.name}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.package.type === "DAY_TOUR"
                            ? "Day tour"
                            : "Overnight"}
                          {item.package.accommodationRequirements.length > 0
                            ? ` · ${item.package.accommodationRequirements
                                .map(
                                  (requirement) =>
                                    `${requirement.quantity}× ${requirement.accommodationTypeName}`,
                                )
                                .join(", ")}`
                            : " · No accommodation required"}
                        </p>
                        {item.unitAssignments.length > 0 && (
                          <p className="mt-1 truncate text-xs text-foreground-muted">
                            Assigned:{" "}
                            {item.unitAssignments
                              .map((assignment) => assignment.unit.code)
                              .join(", ")}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4">
                        <p>{date(item.stay.startDate)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.package.type === "OVERNIGHT"
                            ? `Checkout ${date(item.stay.endDate)}`
                            : "Day tour"}
                        </p>
                      </td>
                      <td className="px-3 py-4">
                        <StatusBadge tone={statusTone(item.status)}>
                          {statusLabels[item.status]}
                        </StatusBadge>
                        {needsAssignment(item) && (
                          <p className="mt-2 max-w-44 text-xs font-medium text-destructive">
                            Deposit verified; unit assignment needed
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-4">
                        <StatusBadge
                          tone={item.deposit.satisfied ? "success" : "warning"}
                        >
                          {item.deposit.satisfied ? "Satisfied" : "Outstanding"}
                        </StatusBadge>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {money(item.deposit.requiredAmount)} required
                        </p>
                      </td>
                      <td className="px-3 py-4">
                        <p className="font-medium">
                          {money(item.paymentSummary.balanceDue)}
                        </p>
                        <p className="mt-1 text-xs capitalize text-muted-foreground">
                          {item.paymentSummary.state
                            .replaceAll("_", " ")
                            .toLowerCase()}
                        </p>
                      </td>
                      <td className="w-28 px-3 py-4">
                        <div className="flex justify-end">
                          <Button
                            size="sm"
                            variant="secondary"
                            className="w-20 justify-center"
                            disabled={loadingDetails === item.id}
                            aria-busy={loadingDetails === item.id}
                            onClick={() => void openDetails(item)}
                          >
                            {loadingDetails === item.id ? "Loading…" : "View"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-border-soft pt-4">
              <p className="text-sm text-muted-foreground">
                {total} {total === 1 ? "reservation" : "reservations"}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((v) => v - 1)}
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
                  onClick={() => setPage((v) => v + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
      {selected && (
        <ReservationDialog
          reservation={selected}
          onClose={() => setSelected(null)}
          onUpdated={(reservation) => {
            setSelected(reservation);
            void load();
          }}
        />
      )}
      {adding && (
        <AddReservationDialog
          onClose={() => setAdding(false)}
          onCreated={(reservation) => {
            setAdding(false);
            setSelected(reservation);
            void load();
          }}
        />
      )}
    </div>
  );
}

function ReservationDialog({
  reservation,
  onClose,
  onUpdated,
}: {
  reservation: StaffReservation;
  onClose: () => void;
  onUpdated: (reservation: StaffReservation) => void;
}) {
  const missing = Math.max(
    requiredUnits(reservation) - reservation.unitAssignments.length,
    0,
  );
  return (
    <Dialog
      title={`Reservation ${reservation.bookingReference}`}
      size="2xl"
      onClose={onClose}
      description={
        <>
          <span className="font-medium text-foreground">
            {reservation.contact.firstName} {reservation.contact.lastName}
          </span>
          <StatusBadge tone={statusTone(reservation.status)}>
            {statusLabels[reservation.status]}
          </StatusBadge>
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
      {needsAssignment(reservation) && (
        <div
          role="status"
          className="mb-5 rounded-lg border border-warning-border bg-warning-soft px-4 py-3 text-sm"
        >
          <p className="font-semibold text-warning">
            Unit assignment follow-up required
          </p>
          <p className="mt-1 text-foreground-muted">
            The deposit is verified, but {missing} required physical{" "}
            {missing === 1 ? "unit is" : "units are"} still unassigned. Do not
            request another payment.
          </p>
        </div>
      )}
      {reservation.status === "EXPIRED" && (
        <div className="mb-5 rounded-lg border border-expired-border bg-expired-soft px-4 py-3 text-sm">
          <p className="font-semibold text-expired">Reservation expired</p>
          <p className="mt-1 text-foreground-muted">
            This unpaid hold is terminal and no longer consumes availability.
          </p>
        </div>
      )}
      {reservation.status === "REJECTED" && (
        <div className="mb-5 rounded-lg border border-destructive-border bg-destructive-soft px-4 py-3 text-sm">
          <p className="font-semibold text-destructive">Reservation rejected</p>
          <p className="mt-1 text-foreground-muted">
            This booking was declined and is no longer active.
          </p>
        </div>
      )}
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
              ["Phone", reservation.contact.phone],
              ["Email", reservation.contact.email],
              ["Special requests", reservation.specialRequests ?? "None"],
            ]}
          />
          <Details
            title="Deposit and balance"
            rows={[
              ["Reservation total", money(reservation.pricing.totalAmount)],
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
                "Payment deadline",
                new Intl.DateTimeFormat("en-PH", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "Asia/Manila",
                }).format(new Date(reservation.deposit.paymentDeadline)),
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
          {reservation.package.accommodationRequirements.length > 0 && (
            <section className="mt-6 border-t border-border-soft pt-5">
              <h3 className="text-sm font-semibold">Physical units</h3>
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
            onReservationUpdated={onUpdated}
          />
          <ReservationActions reservation={reservation} onUpdated={onUpdated} />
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
