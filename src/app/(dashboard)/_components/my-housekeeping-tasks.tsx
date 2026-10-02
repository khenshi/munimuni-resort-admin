"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button, Card, StatusBadge, statusTone } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { listHousekeepingTasks } from "@/lib/housekeeping/housekeeping-api";
import type {
  HousekeepingTaskList,
  HousekeepingTaskStatus,
} from "@/lib/housekeeping/types";

const statusLabels: Record<HousekeepingTaskStatus, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export function MyHousekeepingTasks({ refreshKey }: { refreshKey: number }) {
  const { user } = useAuth();
  const canRead = hasPermission(user, permissions.housekeepingRead);
  const [status, setStatus] = useState<HousekeepingTaskStatus | "">("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<HousekeepingTaskList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    setResult(null);
    setError(null);
    if (!canRead || !user) return;
    setLoading(true);
    void listHousekeepingTasks({
      mine: true,
      status: status || undefined,
      page,
      limit: 5,
    }).then(
      (response) => {
        if (!active) return;
        setResult(response);
        setLoading(false);
      },
      (failure: unknown) => {
        if (!active) return;
        const message =
          failure instanceof ApiRequestError
            ? failure.status === 403
              ? "You do not have permission to view your housekeeping tasks."
              : failure.message
            : "Your tasks could not be loaded. Please try again.";
        setError(
          `${message}${failure instanceof ApiRequestError && failure.requestId ? ` Request ID: ${failure.requestId}` : ""}`,
        );
        setLoading(false);
      },
    );
    return () => {
      active = false;
    };
  }, [canRead, user, status, page, refreshKey, retryKey]);

  if (!canRead || !user) return null;

  return (
    <Card
      title="Housekeeping tasks"
      action={
        <select
          aria-label="Filter my tasks by status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as HousekeepingTaskStatus | "");
            setPage(1);
          }}
          className="shrink-0 rounded-[9px] border border-border bg-surface px-2 py-1.5 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <option value="">All statuses</option>
          {Object.entries(statusLabels).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      }
    >
      {loading ? (
        <p role="status" className="py-4 text-sm text-muted-foreground">
          Loading your tasks…
        </p>
      ) : error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 text-sm text-destructive"
        >
          <p>{error}</p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setRetryKey((current) => current + 1)}
          >
            Retry tasks
          </Button>
        </div>
      ) : result?.data.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">
          {status
            ? "No assigned tasks match this status."
            : "No housekeeping tasks are assigned to you."}
        </p>
      ) : (
        <ul className="divide-y divide-border-soft">
          {result?.data.map((task) => (
            <li key={task.id} className="py-3 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="min-w-0 break-words text-sm font-semibold">
                  {task.accommodationUnit.name} · {task.accommodationUnit.code}
                </p>
                <StatusBadge
                  tone={
                    task.status === "IN_PROGRESS"
                      ? "info"
                      : statusTone(task.status)
                  }
                >
                  {statusLabels[task.status]}
                </StatusBadge>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {task.accommodationUnit.accommodationType.name} · Priority:{" "}
                  {task.status === "COMPLETED" || task.status === "CANCELLED"
                    ? "N/A"
                    : task.priority.toLowerCase()}{" "}
                  ·{" "}
                  {task.source === "CHECKOUT"
                    ? "Checkout cleaning"
                    : "Manual task"}
              </p>
              {task.reservation && (
                <p className="mt-1 break-words text-xs text-muted-foreground">
                  Booking: {task.reservation.bookingReference}
                </p>
              )}
              {task.notes && (
                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground-soft">
                  {task.notes}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      {!loading && !error && result && result.pagination.total > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4">
          <p className="text-xs text-muted-foreground">
            {result.pagination.total} assigned tasks · Page{" "}
            {result.pagination.page} of {result.pagination.totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous tasks
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= result.pagination.totalPages}
              onClick={() => setPage((current) => current + 1)}
            >
              Next tasks
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
