"use client";

import { ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button, EmptyState } from "@/components/ui";
import { useAuth } from "@/components/auth/auth-provider";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { listReservationRevisions } from "@/lib/booking-changes/booking-changes-api";
import {
  summarizeRevision,
  type RevisionDetail,
} from "@/lib/booking-changes/revision-summary";
import type { BookingRevision } from "@/lib/booking-changes/types";

function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Revision history could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to view revision history.";
  if (error.status === 503)
    return "Booking changes are temporarily unavailable.";
  return error.message;
}

export function ReservationRevisionHistory({
  reservationId,
  autoLoad = false,
}: {
  reservationId: string;
  autoLoad?: boolean;
}) {
  const { user } = useAuth();
  const canRead = hasPermission(user, permissions.reservationsAmend);
  const [open, setOpen] = useState(autoLoad);
  const [items, setItems] = useState<BookingRevision[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listReservationRevisions(reservationId);
      setItems(result.data);
      setLoaded(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [reservationId]);

  useEffect(() => {
    if (autoLoad && canRead) void load();
  }, [autoLoad, canRead, load]);
  if (!canRead) return null;

  return (
    <section className="mt-6 border-t border-border-soft pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Revision history</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Changes made to this booking, in chronological order.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          disabled={loading}
          onClick={() => {
            setOpen(true);
            void load();
          }}
        >
          {loaded ? "Refresh history" : "View history"}
        </Button>
      </div>
      {open && (
        <div className="mt-4">
          {loading && (
            <p role="status" className="text-sm text-muted-foreground">
              Loading revision history…
            </p>
          )}
          {error && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
            >
              <span>{error}</span>
              <Button size="sm" variant="secondary" onClick={() => void load()}>
                Retry
              </Button>
            </div>
          )}
          {!loading && !error && items.length === 0 && (
            <EmptyState
              title="No revisions recorded"
              description="Changes to this booking will appear here."
            />
          )}
          {!loading && !error && items.length > 0 && (
            <ol className="space-y-3" aria-label="Booking revisions">
              {[...items]
                .sort((a, b) => a.version - b.version)
                .map((item) => {
                  const initial = item.source === "INITIAL";
                  const details = summarizeRevision(
                    item.before,
                    item.after,
                    initial,
                  );
                  const cancelled =
                    !initial &&
                    details.some(
                      (detail) =>
                        detail.label === "Booking status" &&
                        detail.after === "Cancelled",
                    );
                  return (
                    <li
                      key={item.id}
                      className="rounded-lg border border-border-soft bg-background p-4 text-sm"
                    >
                      <details className="group">
                        <summary className="flex cursor-pointer list-none flex-wrap items-start gap-3 rounded-md focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30 [&::-webkit-details-marker]:hidden">
                          <ChevronRight
                            size={16}
                            aria-hidden="true"
                            className="mt-0.5 shrink-0 text-muted-foreground group-open:rotate-90"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold">
                              {initial
                                ? "Booking created"
                                : cancelled
                                  ? "Booking cancelled"
                                  : "Booking updated"}
                            </p>
                            {!initial && (
                              <p className="mt-1 text-xs text-muted-foreground">
                                Revision {item.version} ·{" "}
                                {item.source === "GUEST"
                                  ? "Guest update"
                                  : "Staff update"}
                              </p>
                            )}
                          </div>
                          <time
                            dateTime={item.createdAt}
                            className="text-xs text-muted-foreground"
                          >
                            {dateTime(item.createdAt)}
                          </time>
                        </summary>
                        {!initial && item.reason && (
                          <p className="mt-2 text-foreground-muted">
                            {item.reason}
                          </p>
                        )}
                        {details.length ? (
                          <RevisionDetails
                            details={details}
                            initial={initial}
                          />
                        ) : (
                          <p className="mt-3 text-sm text-muted-foreground">
                            {initial
                              ? "The booking was created, but readable details are not available in this record."
                              : "Readable field changes are not available in this record."}
                          </p>
                        )}
                      </details>
                    </li>
                  );
                })}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}

const stayLabels = new Set([
  "Booking status",
  "Package",
  "Booking type",
  "Arrival",
  "Departure",
  "Guest count",
  "Nights",
  "Check-in time",
  "Check-out time",
  "Unit assignments",
  "Accommodation requirements",
]);
const contactLabels = new Set([
  "Name",
  "Contact first name",
  "Contact last name",
  "Email",
  "Phone",
  "Special requests",
]);
function RevisionDetails({
  details,
  initial,
}: {
  details: RevisionDetail[];
  initial: boolean;
}) {
  const highlightLabels = [
    "Package",
    "Arrival",
    "Guest count",
    "Booking total",
  ];
  const highlights = initial
    ? highlightLabels.flatMap((label) =>
        details.filter((row) => row.label === label),
      )
    : [];
  let remaining = details.filter((row) => !highlights.includes(row));
  if (initial) {
    remaining = remaining.filter(
      (row) => !["Not provided", "Not recorded", "None"].includes(row.after),
    );
    const names = remaining.filter(
      (row) =>
        row.label === "Contact first name" || row.label === "Contact last name",
    );
    if (names.length)
      remaining = [
        {
          label: "Name",
          before: "",
          after: names.map((row) => row.after).join(" "),
        },
        ...remaining.filter((row) => !names.includes(row)),
      ];
    if (
      details.some(
        (row) => row.label === "Booking type" && row.after === "Day tour",
      )
    )
      remaining = remaining.filter(
        (row) => row.label !== "Departure" && row.label !== "Nights",
      );
  }
  const groups = [
    {
      title: "Stay",
      rows: remaining.filter((row) => stayLabels.has(row.label)),
    },
    {
      title: "Guest contact",
      rows: remaining.filter((row) => contactLabels.has(row.label)),
    },
    {
      title: "Pricing & extras",
      rows: remaining.filter(
        (row) => !stayLabels.has(row.label) && !contactLabels.has(row.label),
      ),
    },
  ].filter((group) => group.rows.length);
  return (
    <div className="mt-4 space-y-4">
      {highlights.length > 0 && (
        <dl className="grid grid-cols-2 gap-4 rounded-lg border border-border-soft bg-surface p-4 lg:grid-cols-4">
          {highlights.map((row) => (
            <div key={row.label} className="min-w-0">
              <dt className="text-xs text-muted-foreground">
                {row.label === "Guest count" ? "Guests" : row.label}
              </dt>
              <dd className="mt-1.5 break-words text-sm font-semibold">
                {row.after}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div
        className={
          initial ? "grid items-start gap-4 lg:grid-cols-2" : "space-y-4"
        }
      >
        {groups.map(({ title, rows }) => (
          <section
            key={title}
            className={`min-w-0 overflow-hidden rounded-lg border border-border-soft bg-surface ${initial && title === "Pricing & extras" ? "lg:col-span-2" : ""}`}
          >
            <h4 className="border-b border-border-soft px-4 py-3 text-sm font-semibold">
              {title}
            </h4>
            <dl
              className={`grid gap-x-6 gap-y-4 p-4 ${initial && title === "Pricing & extras" ? "sm:grid-cols-2 lg:grid-cols-3" : ""}`}
            >
              {rows.map((row) => (
                <div
                  key={row.label}
                  className={
                    initial
                      ? "grid min-w-0 grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3"
                      : "grid min-w-0 gap-2 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] sm:gap-4"
                  }
                >
                  <dt className="text-xs text-muted-foreground">{row.label}</dt>
                  {!initial && (
                    <dd className="min-w-0 break-words text-foreground-muted">
                      <span className="mr-2 text-xs">Before:</span>
                      {row.before}
                    </dd>
                  )}
                  <dd className="min-w-0 break-words font-medium">
                    {!initial && (
                      <span className="mr-2 text-xs font-normal text-muted-foreground">
                        After:
                      </span>
                    )}
                    {row.after}
                    {row.note && (
                      <p className="mt-1 text-xs font-normal text-muted-foreground">
                        {row.note}
                      </p>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
}
