"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  PageHeader,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { listAuditLogs } from "@/lib/audit/audit-api";
import {
  auditActions,
  type AuditAction,
  type AuditLogEntry,
  type AuditTargetType,
} from "@/lib/audit/types";

const actionLabels: Record<AuditAction, string> = {
  AUTH_LOGIN_SUCCEEDED: "Login succeeded",
  AUTH_LOGIN_FAILED: "Login failed",
  AUTH_LOGOUT: "Logged out",
  AUTH_LOGOUT_ALL: "Logged out all sessions",
  AUTH_PASSWORD_CHANGED: "Password changed",
  USER_CREATED: "Staff account created",
  USER_UPDATED: "Staff account updated",
  USER_STATUS_CHANGED: "Staff status changed",
  USER_PASSWORD_RESET: "Staff password reset",
};

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function errorMessage(error: unknown): string {
  return error instanceof ApiRequestError
    ? error.message
    : "Audit history could not be loaded. Please try again.";
}

export function AuditLogsView() {
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [action, setAction] = useState<AuditAction | "">("");
  const [targetType, setTargetType] = useState<AuditTargetType | "">("");
  const [actorIdInput, setActorIdInput] = useState("");
  const [targetIdInput, setTargetIdInput] = useState("");
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");
  const [filters, setFilters] = useState({
    actorId: "",
    targetId: "",
    from: "",
    to: "",
  });
  const [selected, setSelected] = useState<AuditLogEntry | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadEntries = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listAuditLogs({
        page,
        limit: 20,
        action: action || undefined,
        targetType: targetType || undefined,
        actorId: filters.actorId || undefined,
        targetId: filters.targetId || undefined,
        from: filters.from || undefined,
        to: filters.to || undefined,
      });
      setEntries(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught: unknown) {
      setError(errorMessage(caught));
    } finally {
      setIsLoading(false);
    }
  }, [action, filters, page, targetType]);

  useEffect(() => {
    void loadEntries();
  }, [loadEntries]);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setFilters({
      actorId: actorIdInput.trim(),
      targetId: targetIdInput.trim(),
      from: fromInput ? new Date(`${fromInput}T00:00:00`).toISOString() : "",
      to: toInput ? new Date(`${toInput}T23:59:59.999`).toISOString() : "",
    });
  }

  function clearFilters() {
    setPage(1);
    setAction("");
    setTargetType("");
    setActorIdInput("");
    setTargetIdInput("");
    setFromInput("");
    setToInput("");
    setFilters({ actorId: "", targetId: "", from: "", to: "" });
  }

  return (
    <div>
      <PageHeader
        title="Audit logs"
        description="Review staff actions recorded by the backend."
      />

      <Card className="mb-4">
        <form className="space-y-3" onSubmit={applyFilters}>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <select
              value={action}
              onChange={(event) => {
                setPage(1);
                setAction(event.target.value as AuditAction | "");
              }}
              aria-label="Filter by action"
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">All actions</option>
              {auditActions.map((value) => (
                <option key={value} value={value}>
                  {actionLabels[value]}
                </option>
              ))}
            </select>
            <select
              value={targetType}
              onChange={(event) => {
                setPage(1);
                setTargetType(event.target.value as AuditTargetType | "");
              }}
              aria-label="Filter by target type"
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">All target types</option>
              <option value="USER">Staff account</option>
              <option value="AUTH_SESSION">Authentication session</option>
            </select>
            <Input
              value={fromInput}
              onChange={(event) => setFromInput(event.target.value)}
              type="date"
              aria-label="From date"
            />
            <Input
              value={toInput}
              min={fromInput || undefined}
              onChange={(event) => setToInput(event.target.value)}
              type="date"
              aria-label="To date"
            />
          </div>
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto_auto]">
            <Input
              value={actorIdInput}
              onChange={(event) => setActorIdInput(event.target.value)}
              placeholder="Actor UUID"
              aria-label="Filter by actor UUID"
            />
            <Input
              value={targetIdInput}
              onChange={(event) => setTargetIdInput(event.target.value)}
              placeholder="Target UUID"
              aria-label="Filter by target UUID"
            />
            <Button
              type="submit"
              variant="secondary"
              className="justify-center"
            >
              Apply filters
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="justify-center"
              onClick={clearFilters}
            >
              Clear
            </Button>
          </div>
        </form>
      </Card>

      {error && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadEntries()}
          >
            Retry
          </Button>
        </div>
      )}

      <Card>
        {isLoading ? (
          <p
            className="py-16 text-center text-sm text-muted-foreground"
            role="status"
          >
            Loading audit history&hellip;
          </p>
        ) : entries.length === 0 ? (
          <EmptyState
            title="No audit events found"
            description="No security or administrative events match the current filters."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-200 border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="px-3 py-3 font-semibold">Date</th>
                  <th className="px-3 py-3 font-semibold">Actor</th>
                  <th className="px-3 py-3 font-semibold">Action</th>
                  <th className="px-3 py-3 font-semibold">Target</th>
                  <th className="px-3 py-3 text-right font-semibold">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr
                    key={entry.id}
                    className="border-b border-border-soft last:border-0"
                  >
                    <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">
                      {formatDate(entry.createdAt)}
                    </td>
                    <td className="px-3 py-3">
                      {entry.actor ? (
                        <>
                          <p className="font-medium">
                            {entry.actor.firstName} {entry.actor.lastName}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {entry.actor.email}
                          </p>
                        </>
                      ) : (
                        <span className="text-muted-foreground">
                          System or unavailable actor
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3 font-medium">
                      {actionLabels[entry.action]}
                    </td>
                    <td className="px-3 py-3">
                      <span>
                        {entry.targetType === "USER"
                          ? "Staff account"
                          : "Auth session"}
                      </span>
                      {entry.targetId && (
                        <code className="mt-0.5 block text-xs text-muted-foreground">
                          {entry.targetId}
                        </code>
                      )}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Button variant="link" onClick={() => setSelected(entry)}>
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && entries.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4 text-sm text-muted-foreground">
            <span>
              {total} event{total === 1 ? "" : "s"}
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </Button>
              <span>
                Page {page} of {Math.max(totalPages, 1)}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>

      {selected && (
        <Dialog title="Audit event details" onClose={() => setSelected(null)}>
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <Detail label="Action" value={actionLabels[selected.action]} />
            <Detail label="Date" value={formatDate(selected.createdAt)} />
            <Detail
              label="IP address"
              value={selected.ipAddress ?? "Unavailable"}
            />
            <Detail
              label="Target ID"
              value={selected.targetId ?? "Unavailable"}
            />
          </dl>
          <div className="mt-5">
            <p className="text-xs font-semibold text-muted-foreground">
              Client
            </p>
            <p className="mt-1 break-words text-sm">
              {selected.userAgent ?? "Unavailable"}
            </p>
          </div>
          <div className="mt-5">
            <p className="text-xs font-semibold text-muted-foreground">
              Recorded details
            </p>
            <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-background p-3 text-xs leading-5 text-foreground">
              {selected.details
                ? JSON.stringify(selected.details, null, 2)
                : "No additional details"}
            </pre>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-all text-foreground">{value}</dd>
    </div>
  );
}
