"use client";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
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
import { CreateBookingDialog } from "@/app/(dashboard)/bookings/components/create-booking-dialog";

import { useCallback, useEffect, useRef, useState } from "react";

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
  initialPage = 1,
  initialLimit = DEFAULT_PAGE_SIZE,
}: {
  initialView?: View;
  initialPage?: number;
  initialLimit?: number;
}) {
  const router = useRouter();
  const [active, setActive] = useState<View>(initialView);
  const [items, setItems] = useState<StaffReservation[]>([]);
  const [page, setPage] = useState(initialPage);
  const [pageSize, setPageSize] = useState(initialLimit);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [walkInDialogOpen, setWalkInDialogOpen] = useState(
    initialView === "Walk-ins",
  );
  const [walkInBooking, setWalkInBooking] = useState<StaffReservation | null>(
    null,
  );
  const requestSequence = useRef(0);
  const invalidateRequests = useCallback(() => {
    requestSequence.current++;
  }, []);

  const load = useCallback(async () => {
    const request = ++requestSequence.current;
    if (active === "Walk-ins") {
      setItems([]);
      setTotal(0);
      setPages(0);
      setError(null);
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
      if (request !== requestSequence.current) return;
      setItems(result.data);
      setTotal(result.pagination.total);
      setPages(result.pagination.totalPages);
    } catch (caught) {
      if (request !== requestSequence.current) return;
      setError(errorMessage(caught));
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
    const nextView = value as View;
    setActive(nextView);
    setPage(1);
    setWalkInBooking(null);
    setWalkInDialogOpen(nextView === "Walk-ins");
  }

  return (
    <div>
      <PageHeader
        title="Arrivals & departures"
        description="Review a reservation here to complete guest information, resolve readiness blockers, and confirm check-in or check-out. Times follow the saved Manila schedule."
      />
      <Tabs
        tabs={[...views]}
        active={active}
        onChange={changeView}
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
            {walkInBooking ? (
              <>
                <EmptyState
                  icon={CheckCircle2}
                  title="Booking made successfully"
                  description={`${walkInBooking.bookingReference} was created and fully paid.`}
                />
                <Button
                  type="button"
                  onClick={() => {
                    setWalkInBooking(null);
                    setWalkInDialogOpen(true);
                  }}
                >
                  Book again
                </Button>
              </>
            ) : !walkInDialogOpen ? (
              <>
                <EmptyState
                  title="Create a walk-in booking"
                  description="Complete the booking form to record a fully paid reservation."
                />
                <Button
                  type="button"
                  onClick={() => setWalkInDialogOpen(true)}
                >
                  Open booking form
                </Button>
              </>
            ) : null}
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
      {active === "Walk-ins" && walkInDialogOpen && !walkInBooking && (
        <CreateBookingDialog
          initialMode="walk-in"
          onClose={() => setWalkInDialogOpen(false)}
          onCreated={(booking) => {
            setWalkInBooking(booking);
            setWalkInDialogOpen(false);
          }}
        />
      )}
    </div>
  );
}
