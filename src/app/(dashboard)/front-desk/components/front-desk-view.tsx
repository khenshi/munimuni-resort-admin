"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { listReservations } from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";

const views = [
  "Arrivals",
  "Active stays",
  "Overdue stays",
  "Walk-ins",
] as const;
type View = (typeof views)[number];

function todayInManila(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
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
    return "The front-desk queue could not be loaded.";
  if (error.status === 403)
    return "You do not have permission to view reservation queues.";
  if (error.status === 503)
    return "Reservation operations are temporarily unavailable.";
  return error.message;
}

export function FrontDeskView({
  initialView = "Arrivals",
}: {
  initialView?: View;
}) {
  const [active, setActive] = useState<View>(initialView);
  const [items, setItems] = useState<StaffReservation[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (active === "Walk-ins") {
      setItems([]);
      setTotal(0);
      setPages(0);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const today = todayInManila();
      const result = await listReservations({
        status: active === "Arrivals" ? "CONFIRMED" : undefined,
        from: active === "Arrivals" ? today : undefined,
        to: active === "Arrivals" ? today : undefined,
        overdue:
          active === "Overdue stays"
            ? true
            : active === "Active stays"
              ? false
              : undefined,
        page,
        limit: 20,
      });
      setItems(result.data);
      setTotal(result.pagination.total);
      setPages(result.pagination.totalPages);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [active, page]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <PageHeader title="Arrivals & departures" />
      <p className="mb-5 text-sm text-muted-foreground">
        Live queues use the saved Manila schedule. Open the reservation before a
        stay action to review every current blocker.
      </p>
      <Tabs
        tabs={[...views]}
        active={active}
        onChange={(value) => {
          setActive(value as View);
          setPage(1);
        }}
        ariaLabel="Front desk queues"
      />
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      <Card>
        {active === "Walk-ins" ? (
          <EmptyState
            title="Walk-in registration is not connected"
            description="No walk-in reservation endpoint exists in the current backend contract."
          />
        ) : loading ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading front-desk queue…
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title={`No ${active.toLowerCase()}`}
            description="No reservations currently match this backend queue."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-220 text-left text-sm">
                <thead>
                  <tr className="border-b border-border text-xs text-muted-foreground">
                    <th className="p-3">Reservation</th>
                    <th className="p-3">Guest</th>
                    <th className="p-3">Package</th>
                    <th className="p-3">Schedule</th>
                    <th className="p-3">Readiness summary</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-border-soft last:border-0"
                    >
                      <td className="p-3 font-semibold">
                        {item.bookingReference}
                      </td>
                      <td className="p-3">
                        {item.contact.firstName} {item.contact.lastName}
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {item.stay.guestCount} guests
                        </span>
                      </td>
                      <td className="p-3">{item.package.name}</td>
                      <td className="p-3">
                        {dateTime(
                          active === "Arrivals"
                            ? item.schedule.scheduledCheckInAt
                            : item.schedule.scheduledCheckOutAt,
                        )}
                      </td>
                      <td className="p-3 text-xs">
                        <span
                          className={
                            item.occupantRegistration.complete
                              ? "text-foreground"
                              : "text-destructive"
                          }
                        >
                          {item.occupantRegistration.registeredCount}/
                          {item.occupantRegistration.expectedCount} guests
                        </span>
                        <span className="block">
                          Balance ₱{item.paymentSummary.balanceDue}
                        </span>
                        {item.unitAssignments.length > 0 && (
                          <span className="block">
                            Units:{" "}
                            {item.unitAssignments
                              .map((entry) => entry.unit.code)
                              .join(", ")}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <Link
                          href={`/bookings?search=${encodeURIComponent(item.bookingReference)}`}
                          className="inline-flex rounded-lg border border-border bg-surface px-3 py-2 text-xs font-semibold text-foreground no-underline hover:bg-background"
                        >
                          Review{" "}
                          {active === "Arrivals" ? "check-in" : "check-out"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-border-soft pt-4 text-sm">
              <span>{total} reservations</span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((value) => value - 1)}
                >
                  Previous
                </Button>
                <span>
                  {page} / {Math.max(pages, 1)}
                </span>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= pages}
                  onClick={() => setPage((value) => value + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
