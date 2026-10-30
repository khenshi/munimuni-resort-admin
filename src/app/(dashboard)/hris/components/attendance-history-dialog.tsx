"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { createPortal } from "react-dom";
import { ActionButton, Button, Dialog, EmptyState } from "@/components/ui";
import { getStaff } from "@/lib/staff/staff-api";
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
  return Number.isFinite(Date.parse(value))
    ? dateTimeFormat.format(new Date(value))
    : "Time unavailable";
}

function snapshotValue(
  snapshot: Record<string, unknown> | null,
  key: string,
): string {
  if (!snapshot || !Object.hasOwn(snapshot, key))
    return "Not saved in this revision";
  const value = snapshot[key];
  if (value === null || value === undefined || value === "")
    return key === "breakMinutes"
      ? "Not saved in this revision"
      : "Not recorded";
  if (key === "actualStart" || key === "actualEnd") {
    return typeof value === "string" && Number.isFinite(Date.parse(value))
      ? timeFormat.format(new Date(value))
      : "Time unavailable";
  }
  if (key === "breakMinutes") return `${String(value)} minutes`;
  return key === "outcome"
    ? String(value)
        .toLowerCase()
        .replace(/^./, (value) => value.toUpperCase())
    : String(value);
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
      <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
        {[
          ["Outcome", "outcome"],
          ["Actual start", "actualStart"],
          ["Actual end", "actualEnd"],
          ["Break", "breakMinutes"],
        ].map(([label, key]) => (
          <div key={key} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 wrap-anywhere font-medium text-foreground-soft">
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
  canReadActors = false,
}: {
  attendanceId: string;
  actorNames: Record<string, string>;
  staffName?: string;
  canReadActors?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AttendanceHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolvedActors, setResolvedActors] = useState<Record<string, string>>(
    {},
  );
  const generation = useRef(0);
  useEffect(() => {
    const sequence = generation;
    return () => {
      sequence.current++;
    };
  }, [attendanceId]);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);
  const close = useCallback(() => {
    generation.current++;
    setOpen(false);
    setLoading(false);
  }, []);

  async function load() {
    const request = ++generation.current;
    setLoading(true);
    setError(null);
    try {
      const result = await listAttendanceHistory(attendanceId);
      if (request !== generation.current) return;
      setItems([...result].sort((a, b) => a.version - b.version));
      if (canReadActors) {
        const unknown = [...new Set(result.map((item) => item.actorId))].filter(
          (id) => !actorNames[id] && !resolvedActors[id],
        );
        const names: Record<string, string> = {};
        let next = 0;
        await Promise.all(
          Array.from({ length: Math.min(4, unknown.length) }, async () => {
            while (next < unknown.length && request === generation.current) {
              const id = unknown[next++];
              try {
                const actor = await getStaff(id);
                names[id] = `${actor.firstName} ${actor.lastName}`.trim();
              } catch {
                /* History remains readable when an actor cannot be resolved. */
              }
            }
          }),
        );
        if (request === generation.current)
          setResolvedActors((previous) => ({ ...previous, ...names }));
      }
    } catch (caught) {
      if (request !== generation.current) return;
      setError(
        hrisErrorMessage(
          caught,
          "Attendance history could not be loaded. Try again.",
          "attendance record",
        ),
      );
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }

  return (
    <>
      <ActionButton
        action="view"
        size="sm"
        disabled={loading}
        onClick={() => {
          setOpen(true);
          void load();
        }}
      >
        View history
      </ActionButton>
      {open &&
        createPortal(
          <Dialog
            title="Attendance history"
            description={[staffName, "Applied attendance changes"]
              .filter(Boolean)
              .join(" · ")}
            size="lg"
            className="overflow-hidden"
            onClose={close}
            footer={
              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  disabled={loading}
                  onClick={() => void load()}
                >
                  Refresh history
                </Button>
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
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void load()}
                >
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
                    className="overflow-hidden rounded-xl border border-border bg-surface text-sm"
                  >
                    <details open className="group">
                      <summary className="flex cursor-pointer list-none items-start gap-3 p-4 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-primary/30 sm:p-5 [&::-webkit-details-marker]:hidden">
                        <ChevronDown
                          aria-hidden="true"
                          size={16}
                          className="mt-0.5 shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
                        />
                        <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold">
                              {item.version === 1
                                ? "Attendance recorded"
                                : "Attendance corrected"}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Revision {item.version}
                            </p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              By{" "}
                              {actorNames[item.actorId] ||
                                resolvedActors[item.actorId] ||
                                "Name unavailable"}
                            </p>
                          </div>
                          <time
                            dateTime={item.createdAt}
                            className="text-xs text-muted-foreground"
                          >
                            {dateTime(item.createdAt)}
                          </time>
                        </div>
                      </summary>
                      <div className="border-t border-border-soft p-4 sm:p-5">
                        <div className="rounded-lg bg-background px-3 py-3">
                          <p className="text-xs font-semibold text-muted-foreground">
                            Reason
                          </p>
                          <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-foreground-soft">
                            {item.reason?.trim() || "No reason recorded"}
                          </p>
                        </div>
                        {[
                          "outcome",
                          "actualStart",
                          "actualEnd",
                          "breakMinutes",
                        ].some((key) => !Object.hasOwn(item.snapshot, key)) && (
                          <p className="mt-3 text-xs leading-5 text-muted-foreground">
                            This older history entry only includes some
                            attendance details.
                          </p>
                        )}
                        <div
                          className={`mt-4 grid gap-3 ${index > 0 ? "md:grid-cols-2" : ""}`}
                        >
                          {index > 0 && (
                            <SnapshotValues
                              title="Before"
                              snapshot={items[index - 1].snapshot}
                            />
                          )}
                          <SnapshotValues
                            title={
                              item.version === 1
                                ? "Recorded attendance"
                                : "After correction"
                            }
                            snapshot={item.snapshot}
                          />
                        </div>
                      </div>
                    </details>
                  </li>
                ))}
              </ol>
            )}
          </Dialog>,
          document.body,
        )}
    </>
  );
}
