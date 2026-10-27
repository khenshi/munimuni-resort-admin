"use client";

import { useCallback, useState } from "react";
import { Button, Dialog, EmptyState } from "@/components/ui";
import { hrisErrorMessage } from "@/lib/hris/error-messages";
import { listAttendanceHistory } from "@/lib/hris";
import type { AttendanceHistoryEntry } from "@/lib/hris";

const dateTimeFormat = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Manila",
});

const timeFormat = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Manila",
});

function dateTime(value: string) {
  return dateTimeFormat.format(new Date(value));
}

function snapshotValue(
  snapshot: Record<string, unknown> | null,
  key: string,
): string {
  if (!snapshot) return "No previous value";
  const value = snapshot[key];
  if (value === null || value === undefined || value === "") return "Not recorded";
  if (key === "actualStart" || key === "actualEnd") {
    return typeof value === "string" ? timeFormat.format(new Date(value)) : "Not recorded";
  }
  if (key === "breakMinutes") return `${String(value)} minutes`;
  return String(value);
}

function SnapshotValues({
  snapshot,
  title,
}: {
  snapshot: Record<string, unknown> | null;
  title: string;
}) {
  return (
    <div className="rounded-lg border border-border-soft bg-background p-3">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {title}
      </h4>
      <dl className="mt-2 space-y-1 text-sm">
        {[
          ["Outcome", "outcome"],
          ["Actual start", "actualStart"],
          ["Actual end", "actualEnd"],
          ["Break", "breakMinutes"],
        ].map(([label, key]) => (
          <div key={key} className="flex flex-wrap justify-between gap-2">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="text-right text-foreground-soft">
              {snapshotValue(snapshot, key)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function AttendanceHistoryDialog({
  attendanceId,
  actorNames,
  staffName,
}: {
  attendanceId: string;
  actorNames: Record<string, string>;
  staffName?: string;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AttendanceHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = useCallback(() => setOpen(false), []);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      setItems(await listAttendanceHistory(attendanceId));
      setLoaded(true);
    } catch (caught) {
      setError(
        hrisErrorMessage(
          caught,
          "Attendance history could not be loaded. Try again.",
          "attendance record",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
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
      {open && (
        <Dialog
          title="Attendance history"
          description={staffName}
          size="lg"
          onClose={close}
          footer={
            <div className="flex justify-end">
              <Button variant="secondary" onClick={close}>
                Close
              </Button>
            </div>
          }
        >
          {loading && (
            <p role="status" className="text-sm text-muted-foreground">
              Loading attendance history…
            </p>
          )}
          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive-border bg-destructive-soft px-3 py-2 text-sm text-destructive"
            >
              <span>{error}</span>
              <Button size="sm" variant="secondary" onClick={() => void load()}>
                Retry
              </Button>
            </div>
          )}
          {!loading && !error && items.length === 0 && (
            <EmptyState
              title="No attendance history"
              description="No applied attendance revisions are available for this record."
            />
          )}
          {!loading && !error && items.length > 0 && (
            <ol className="space-y-3" aria-label="Attendance history entries">
              {items.map((item, index) => (
                <li
                  key={`${item.version}-${item.createdAt}`}
                  className="rounded-lg border border-border-soft bg-background p-3 text-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold">Version {item.version}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        By {actorNames[item.actorId] ?? "Actor details unavailable"}
                      </p>
                    </div>
                    <time className="text-xs text-muted-foreground">
                      {dateTime(item.createdAt)}
                    </time>
                  </div>
                  <p className="mt-3 text-foreground-soft">
                    {item.reason?.trim() || "No reason recorded"}
                  </p>
                  <div className="mt-3 grid gap-3 md:grid-cols-2">
                    <SnapshotValues
                      title={index === 0 ? "Before · initial" : "Before"}
                      snapshot={index === 0 ? null : items[index - 1].snapshot}
                    />
                    <SnapshotValues title="After" snapshot={item.snapshot} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Dialog>
      )}
    </>
  );
}
