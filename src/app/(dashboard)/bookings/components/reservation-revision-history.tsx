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

const MISSING = Symbol("missing");
type SnapshotValue = unknown | typeof MISSING;

interface SnapshotRow {
  path: string;
  before: SnapshotValue;
  after: SnapshotValue;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function recordValue(
  record: Record<string, unknown>,
  key: string,
): SnapshotValue {
  return Object.prototype.hasOwnProperty.call(record, key)
    ? record[key]
    : MISSING;
}

function valuesEqual(left: SnapshotValue, right: SnapshotValue): boolean {
  if (left === MISSING || right === MISSING) return left === right;
  if (Object.is(left, right)) return true;
  if (Array.isArray(left) && Array.isArray(right)) {
    return (
      left.length === right.length &&
      left.every((value, index) => valuesEqual(value, right[index]))
    );
  }
  if (isRecord(left) && isRecord(right)) {
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    return (
      leftKeys.length === rightKeys.length &&
      leftKeys.every(
        (key) =>
          Object.prototype.hasOwnProperty.call(right, key) &&
          valuesEqual(left[key], right[key]),
      )
    );
  }
  return false;
}

function collectRows(
  before: SnapshotValue,
  after: SnapshotValue,
  path: string,
  depth: number,
  initial: boolean,
): SnapshotRow[] {
  if (!initial && valuesEqual(before, after)) return [];

  const canExpand =
    depth < 2 &&
    ((isRecord(before) && isRecord(after)) ||
      (initial && after !== MISSING && isRecord(after)));

  if (!canExpand) {
    return [{ path: path || "Snapshot", before, after }];
  }

  const keys = new Set<string>();
  if (isRecord(before)) Object.keys(before).forEach((key) => keys.add(key));
  if (isRecord(after)) Object.keys(after).forEach((key) => keys.add(key));

  return Array.from(keys).flatMap((key) => {
    const nextPath = path ? `${path}.${key}` : key;
    const beforeValue = isRecord(before) ? recordValue(before, key) : MISSING;
    const afterValue = isRecord(after) ? recordValue(after, key) : MISSING;
    return collectRows(beforeValue, afterValue, nextPath, depth + 1, initial);
  });
}

function snapshotRows(
  before: unknown,
  after: unknown,
  initial: boolean,
): SnapshotRow[] {
  return collectRows(initial ? MISSING : before, after, "", 0, initial);
}

function humanizeSegment(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase())
    .replace(/\bId\b/g, "ID");
}

function humanizePath(path: string): string {
  return path.split(".").map(humanizeSegment).join(" / ");
}

function formatSnapshotValue(value: SnapshotValue): string {
  if (value === MISSING) return "Not present";
  if (value === null) return "None";
  if (typeof value === "string") return value || "Empty";
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return "Empty list";
    const isShortPrimitiveList =
      value.length <= 4 &&
      value.every(
        (item) =>
          item === null ||
          typeof item === "string" ||
          typeof item === "number" ||
          typeof item === "boolean",
      );
    return isShortPrimitiveList
      ? value.map((item) => formatSnapshotValue(item)).join(", ")
      : `${value.length} item${value.length === 1 ? "" : "s"}`;
  }
  if (isRecord(value)) {
    const count = Object.keys(value).length;
    return `${count} field${count === 1 ? "" : "s"}`;
  }
  return "Unavailable";
}

function RawSnapshot({
  title,
  value,
}: {
  title: string;
  value: SnapshotValue;
}) {
  const content =
    value === MISSING
      ? "Not present"
      : (JSON.stringify(value, null, 2) ?? "Unavailable");

  return (
    <div className="min-w-0">
      <p className="text-xs font-semibold text-muted-foreground">{title}</p>
      <pre className="mt-1 max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-md bg-surface p-3 text-[11px] leading-4 text-foreground-muted">
        {content}
      </pre>
    </div>
  );
}

function SnapshotComparison({
  before,
  after,
  initial,
}: {
  before: unknown;
  after: unknown;
  initial: boolean;
}) {
  const rows = snapshotRows(before, after, initial);

  return (
    <div className="mt-3 space-y-3">
      <div className="overflow-hidden rounded-lg border border-border-soft bg-background">
        <div
          className={
            initial
              ? "hidden border-b border-border-soft bg-surface px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:grid sm:grid-cols-[minmax(140px,0.8fr)_minmax(0,1.2fr)] sm:gap-3"
              : "hidden border-b border-border-soft bg-surface px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground sm:grid sm:grid-cols-[minmax(140px,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] sm:gap-3"
          }
        >
          <span>Field</span>
          {!initial && <span>Before</span>}
          <span>{initial ? "Initial value" : "After"}</span>
        </div>
        {rows.length === 0 ? (
          <p className="px-3 py-4 text-sm text-foreground-muted">
            {initial
              ? "No initial snapshot values were returned."
              : "No field-level changes in this revision."}
          </p>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            {rows.map((row) => (
              <div
                key={row.path}
                className={
                  initial
                    ? "grid gap-2 border-b border-border-soft px-3 py-3 last:border-b-0 sm:grid-cols-[minmax(140px,0.8fr)_minmax(0,1.2fr)] sm:gap-3"
                    : "grid gap-2 border-b border-border-soft px-3 py-3 last:border-b-0 sm:grid-cols-[minmax(140px,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] sm:gap-3"
                }
              >
                <div className="min-w-0 text-sm font-medium text-foreground">
                  {humanizePath(row.path)}
                </div>
                {!initial && (
                  <div className="min-w-0 break-words text-sm text-foreground-muted">
                    <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground sm:hidden">
                      Before:
                    </span>
                    {formatSnapshotValue(row.before)}
                  </div>
                )}
                <div className="min-w-0 break-words text-sm text-foreground-muted">
                  <span className="mr-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground sm:hidden">
                    {initial ? "Value:" : "After:"}
                  </span>
                  {formatSnapshotValue(row.after)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <details className="rounded-lg border border-border-soft bg-background">
        <summary className="cursor-pointer px-3 py-2 text-xs font-semibold text-muted-foreground">
          View technical snapshot
        </summary>
        <div className="grid gap-3 border-t border-border-soft p-3 md:grid-cols-2">
          {!initial && <RawSnapshot title="Before JSON" value={before} />}
          <RawSnapshot
            title={initial ? "Initial JSON" : "After JSON"}
            value={after}
          />
        </div>
      </details>
    </div>
  );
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
                  <SnapshotComparison
                    before={item.before}
                    after={item.after}
                    initial={item.source === "INITIAL"}
                  />
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
