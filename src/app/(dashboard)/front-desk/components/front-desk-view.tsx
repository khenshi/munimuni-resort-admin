"use client";
import { useRouter } from "next/navigation";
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
  ActionButton,
  Card,
  EmptyState,
  PageHeader,
  Tabs,
} from "@/components/ui";
import { CreateBookingButton } from "@/app/(dashboard)/bookings/components/create-booking-dialog";

import { useCallback, useEffect, useRef, useState } from "react";

import { ApiRequestError } from "@/lib/api";
import { listReservations } from "@/lib/reservations/reservations-api";
import type {
  ReservationList,
  ReservationListQuery,
  StaffReservation,
} from "@/lib/reservations/types";

const views = [
  "Arrivals",
  "Active stays",
  "Overdue stays",
] as const;
type View = (typeof views)[number];
type QueueCounts = Record<View, number | null>;
type QueueLoadResult =
  | { kind: "success"; view: View; result: ReservationList }
  | { kind: "error"; view: View; error: unknown };

function emptyQueueCounts(): QueueCounts {
  return {
    Arrivals: null,
    "Active stays": null,
    "Overdue stays": null,
  };
}

function queueFilters(view: View, today: string): ReservationListQuery {
  return {
    status: view === "Arrivals" ? "CONFIRMED" : undefined,
    from: view === "Arrivals" ? today : undefined,
    to: view === "Arrivals" ? today : undefined,
    overdue:
      view === "Overdue stays"
        ? true
        : view === "Active stays"
          ? false
          : undefined,
  };
}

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
  initialPage = 1,
  initialLimit = DEFAULT_PAGE_SIZE,
  initialWalkInOpen = false,
}: {
  initialView?: View;
  initialPage?: number;
  initialLimit?: number;
  initialWalkInOpen?: boolean;
}) {
  const router = useRouter();
  const [active, setActive] = useState<View>(initialView);
  const [items, setItems] = useState<StaffReservation[]>([]);
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(initialLimit);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [queueCounts, setQueueCounts] = useState<QueueCounts>(
    emptyQueueCounts,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestSequence = useRef(0);
  const invalidateRequests = useCallback(() => {
    requestSequence.current++;
  }, []);

  const load = useCallback(async () => {
    const request = ++requestSequence.current;
    setLoading(true);
    setError(null);
    setQueueCounts(emptyQueueCounts());
    try {
      const today = todayInManila();
      const results = await Promise.all(
        views.map(async (view): Promise<QueueLoadResult> => {
          try {
            const result = await listReservations({
              ...queueFilters(view, today),
              page: view === active ? page : 1,
              limit: view === active ? pageSize : 1,
            });
            return { kind: "success", view, result };
          } catch (caught) {
            return { kind: "error", view, error: caught };
          }
        }),
      );
      if (request !== requestSequence.current) return;
      const nextCounts = emptyQueueCounts();
      for (const result of results) {
        if (result.kind === "success") {
          nextCounts[result.view] = result.result.pagination.total;
        }
      }
      setQueueCounts(nextCounts);

      const activeResult = results.find((result) => result.view === active);
      if (!activeResult) {
        setError("The front-desk queue could not be loaded.");
      } else if (activeResult.kind === "error") {
        setError(errorMessage(activeResult.error));
      } else {
        setItems(activeResult.result.data);
        setTotal(activeResult.result.pagination.total);
        setPages(activeResult.result.pagination.totalPages);
      }
    } finally {
      if (request === requestSequence.current) setLoading(false);
    }
  }, [active, page, pageSize]);

  useEffect(() => {
    void load();
    return invalidateRequests;
  }, [load, invalidateRequests]);

  function openReservation(id: string) {
    const returnTo = `/front-desk?${new URLSearchParams({ view: active, page: String(page), limit: String(pageSize) })}`;
    router.push(
      `/bookings/${encodeURIComponent(id)}?returnTo=${encodeURIComponent(returnTo)}`,
    );
  }

  function changeView(value: string) {
    const nextView = views.find((view) => view === value);
    if (!nextView) return;
    setActive(nextView);
    setPage(1);
  }

  return (
    <div>
      <PageHeader
        title="Arrivals & departures"
        description="Review a reservation here to complete guest information, resolve readiness blockers, and confirm check-in or check-out. Times follow the saved Manila schedule."
      />
      <div className="flex flex-wrap items-start justify-between gap-3 [&>[role=tablist]]:mb-0">
        <Tabs
          tabs={[...views]}
          counts={queueCounts}
          active={active}
          onChange={changeView}
          ariaLabel="Front desk queues"
        />
        <CreateBookingButton
          label="Walk-in"
          initialMode="walk-in"
          fixedMode="walk-in"
          initialOpen={initialWalkInOpen}
          onCreated={() => {
            void load();
          }}
        />
      </div>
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
        {loading ? (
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
                        <ActionButton
                          action="review"
                          iconOnly
                          size="sm"
                          onClick={() => void openReservation(item.id)}
                        >
                          Review
                        </ActionButton>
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
