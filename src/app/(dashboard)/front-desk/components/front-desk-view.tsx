"use client";
import Link from "next/link";
import {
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
  EmptyState,
  PageHeader,
  Tabs,
} from "@/components/ui";

import { ActionLink } from "@/components/ui/action-link";
import { useCallback, useEffect, useState } from "react";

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
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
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
        limit: pageSize,
      });
      setItems(result.data);
      setTotal(result.pagination.total);
      setPages(result.pagination.totalPages);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [active, page, pageSize]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div>
      <PageHeader
        title="Arrivals & departures"
        description="Live queues use the saved Manila schedule. Open the reservation before a stay action to review every current blocker."
      />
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
          <div className="flex flex-col items-center pb-6">
            <EmptyState
              title="Create a walk-in booking"
              description="Open Bookings and choose Walk-in today to record a fully paid reservation."
            />
            <Link
              href="/bookings"
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Open bookings
            </Link>
          </div>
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
            description="No reservations match these filters."
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Front Desk reservations"
                columns={[
                  { width: 210 },
                  { width: 170 },
                  { width: 210 },
                  { width: 200 },
                  { width: 210 },
                  { width: 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Reservation</TableHead>
                    <TableHead>Guest</TableHead>
                    <TableHead>Package</TableHead>
                    <TableHead>Schedule</TableHead>
                    <TableHead>Readiness summary</TableHead>
                    <TableHead sticky>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-semibold">
                        <span className="[overflow-wrap:anywhere]">
                          {item.bookingReference}
                        </span>
                      </TableCell>
                      <TableCell>
                        <TruncatedText>
                          {item.contact.firstName} {item.contact.lastName}
                        </TruncatedText>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {item.stay.guestCount} guests
                        </span>
                      </TableCell>
                      <TableCell>
                        <TruncatedText>{item.package.name}</TruncatedText>
                      </TableCell>
                      <TableCell>
                        {dateTime(
                          active === "Arrivals"
                            ? item.schedule.scheduledCheckInAt
                            : item.schedule.scheduledCheckOutAt,
                        )}
                      </TableCell>
                      <TableCell className="text-xs">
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
                      </TableCell>
                      <TableCell sticky>
                        <ActionLink
                          href={`/bookings?search=${encodeURIComponent(item.bookingReference)}`}
                        >
                          Review
                        </ActionLink>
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
            totalPages={pages}
            total={total}
            count={items.length}
            disabled={loading}
            onPageChange={setPage}
          />
        )}
      </Card>
    </div>
  );
}
