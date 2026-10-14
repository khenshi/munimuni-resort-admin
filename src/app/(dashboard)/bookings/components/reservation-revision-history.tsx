"use client";

import { useState } from "react";
import { Button, EmptyState } from "@/components/ui";
import { useAuth } from "@/components/auth/auth-provider";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { listReservationRevisions } from "@/lib/booking-changes/booking-changes-api";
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
}: {
  reservationId: string;
}) {
  const { user } = useAuth();
  const canRead = hasPermission(user, permissions.reservationsAmend);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<BookingRevision[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!canRead) return null;

  async function load() {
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
  }

  return (
    <section className="mt-6 border-t border-border-soft pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Revision history</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Immutable booking snapshots recorded by the server.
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
              description="The booking has no immutable revision entries yet."
            />
          )}
          {!loading && !error && items.length > 0 && (
            <ol className="space-y-3" aria-label="Booking revisions">
              {items.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-border-soft bg-background px-3 py-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      Version {item.version} · {item.source}
                    </p>
                    <time className="text-xs text-muted-foreground">
                      {dateTime(item.createdAt)}
                    </time>
                  </div>
                  <p className="mt-2 text-foreground-muted">{item.reason}</p>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <Snapshot title="Before" value={item.before} />
                    <Snapshot title="After" value={item.after} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}

function Snapshot({ title, value }: { title: string; value: unknown }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{title}</p>
      <pre className="mt-1 max-h-48 overflow-auto rounded-md bg-surface p-2 text-[11px] leading-4 text-foreground-muted">
        {JSON.stringify(value, null, 2)}
      </pre>
    </div>
  );
}
