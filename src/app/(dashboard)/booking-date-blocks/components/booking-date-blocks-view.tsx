"use client";

import { Ban, CalendarOff, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import {
  ActionButton,
  ActionPill,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import {
  createBookingDateBlock,
  deactivateBookingDateBlock,
  getBookingDateBlockConflicts,
  listBookingDateBlocks,
  type BookingDateBlock,
  type BookingDateBlockConflict,
  type BookingDateBlockStatus,
} from "@/lib/booking-date-blocks";

type StatusFilter = "" | BookingDateBlockStatus;

function manilaToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function addDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "Asia/Manila",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

function inclusiveEnd(block: BookingDateBlock): string {
  return addDays(block.endDate, -1);
}

function errorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof ApiRequestError)) return fallback;
  if (error.status === 403)
    return "You do not have permission to manage booking date blocks.";
  if (
    error.status === 409 &&
    error.body?.code === "BOOKING_DATE_BLOCK_BOOKING_CONFLICT"
  )
    return "These dates overlap existing bookings. Choose different dates.";
  if (error.status === 409)
    return `${error.message} Refresh the list before trying again.`;
  if (error.status === 429) return "Too many requests. Please try again later.";
  if (error.status === 503)
    return "The booking date block service is temporarily unavailable.";
  return error.requestId
    ? `${error.message} Request ID: ${error.requestId}`
    : error.message;
}

function conflictStatus(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function conflictKind(conflict: BookingDateBlockConflict): string {
  if (conflict.kind === "CHECKOUT_HOLD") return "Checkout hold";
  if (conflict.kind === "BOOKING_CHANGE_HOLD") return "Booking-change hold";
  return "Reservation";
}

export function BookingDateBlocksView() {
  const today = manilaToday();
  const createFormId = useId();
  const [createOpen, setCreateOpen] = useState(false);
  const [blocks, setBlocks] = useState<BookingDateBlock[]>([]);
  const [status, setStatus] = useState<StatusFilter>("ACTIVE");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [startDate, setStartDate] = useState(today);
  const [blockedThrough, setBlockedThrough] = useState(today);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deactivating, setDeactivating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [bookingConflicts, setBookingConflicts] = useState<
    BookingDateBlockConflict[]
  >([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [deactivateTarget, setDeactivateTarget] =
    useState<BookingDateBlock | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listBookingDateBlocks({
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
        ...(status ? { status } : {}),
      });
      setBlocks(result.data);
    } catch (caught: unknown) {
      setError(
        errorMessage(caught, "Booking date blocks could not be loaded."),
      );
    } finally {
      setLoading(false);
    }
  }, [from, status, to]);

  useEffect(() => {
    void load();
  }, [load]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setFormError(null);
    setBookingConflicts([]);
    setNotice(null);
    if (!startDate || !blockedThrough) {
      setFormError("Select a start date and blocked-through date.");
      return;
    }
    if (startDate < today) {
      setFormError("The block cannot start in the past.");
      return;
    }
    if (blockedThrough < startDate) {
      setFormError(
        "The blocked-through date must be on or after the start date.",
      );
      return;
    }
    const days =
      Math.round(
        (Date.parse(`${blockedThrough}T00:00:00.000Z`) -
          Date.parse(`${startDate}T00:00:00.000Z`)) /
          86_400_000,
      ) + 1;
    if (days > 365) {
      setFormError("A block cannot exceed 365 days.");
      return;
    }
    setSaving(true);
    void createBookingDateBlock({
      startDate,
      endDate: addDays(blockedThrough, 1),
      ...(reason.trim() ? { reason: reason.trim() } : {}),
    })
      .then(() => {
        setCreateOpen(false);
        setReason("");
        setNotice("Booking dates blocked successfully.");
        return load();
      })
      .catch((caught: unknown) => {
        setBookingConflicts(getBookingDateBlockConflicts(caught));
        setFormError(
          errorMessage(caught, "The booking dates could not be blocked."),
        );
      })
      .finally(() => setSaving(false));
  }

  function confirmDeactivate() {
    if (!deactivateTarget) return;
    setDeactivating(true);
    void deactivateBookingDateBlock(deactivateTarget.id)
      .then(() => {
        setDeactivateTarget(null);
        setNotice("Booking date block reopened successfully.");
        return load();
      })
      .catch((caught: unknown) => {
        setError(
          errorMessage(caught, "The booking date block could not be reopened."),
        );
      })
      .finally(() => setDeactivating(false));
  }

  return (
    <div>
      <PageHeader
        title="Booking date blocks"
        description="Prevent new bookings across all day-tour and overnight packages for selected dates."
      >
        <Button
          variant="secondary"
          onClick={() => void load()}
          disabled={loading}
        >
          <RefreshCw aria-hidden="true" size={15} />
          Refresh
        </Button>
        <Button
          onClick={() => {
            setStartDate(today);
            setBlockedThrough(today);
            setReason("");
            setFormError(null);
            setBookingConflicts([]);
            setCreateOpen(true);
          }}
        >
          <CalendarOff aria-hidden="true" size={15} /> Block booking dates
        </Button>
      </PageHeader>

      {error && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive">
          <span role="alert">{error}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}

      <Card className="mb-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Status">
            <Select
              aria-label="Block status"
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as StatusFilter)
              }
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="">All statuses</option>
            </Select>
          </Field>
          <Field label="From">
            <Input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </Field>
          <Field label="Through">
            <Input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => setTo(event.target.value)}
            />
          </Field>
        </div>
      </Card>

      <Card>
        {loading ? (
          <p
            role="status"
            className="py-12 text-center text-sm text-muted-foreground"
          >
            Loading booking date blocks…
          </p>
        ) : blocks.length === 0 ? (
          <EmptyState
            icon={CalendarOff}
            title="No booking date blocks"
            description="No blocks match the selected filters."
          />
        ) : (
          <Table
            label="Booking date blocks"
            columns={[
              { width: 190 },
              { width: 180 },
              { width: 230 },
              { width: 150 },
              { width: 120, fixed: true },
            ]}
            minWidth={760}
          >
            <TableHeader>
              <TableRow>
                <TableHead>Blocked dates</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Created by</TableHead>
                <TableHead>Status</TableHead>
                <TableHead align="right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {blocks.map((block) => (
                <TableRow key={block.id}>
                  <TableCell>
                    <span className="font-semibold">
                      {formatDate(block.startDate)}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      through {formatDate(inclusiveEnd(block))}
                    </span>
                  </TableCell>
                  <TableCell wrap>
                    {block.reason || (
                      <span className="text-muted-foreground">
                        No reason provided
                      </span>
                    )}
                  </TableCell>
                  <TableCell wrap>
                    <span>{block.createdBy.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTime(block.createdAt)}
                    </span>
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      tone={block.status === "ACTIVE" ? "success" : "neutral"}
                    >
                      {block.status === "ACTIVE" ? "Active" : "Inactive"}
                    </StatusBadge>
                  </TableCell>
                  <TableCell align="right">
                    {block.status === "ACTIVE" ? (
                      <ActionPill name="booking date block">
                        <ActionButton
                          action="reopen"
                          iconOnly
                          aria-label="Reopen booking dates"
                          onClick={() => setDeactivateTarget(block)}
                        >
                          Reopen dates
                        </ActionButton>
                      </ActionPill>
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        {block.deactivatedBy?.name
                          ? `Reopened by ${block.deactivatedBy.name}`
                          : "Reopened"}
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      {createOpen && (
        <Dialog
          title="Block booking dates"
          description="Prevent new bookings for a date range."
          size="md"
          onClose={() => {
            if (!saving) setCreateOpen(false);
          }}
          footer={
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={saving}
                onClick={() => setCreateOpen(false)}
              >
                Cancel
              </Button>
              <Button form={createFormId} type="submit" loading={saving}>
                <CalendarOff aria-hidden="true" size={15} /> Block dates
              </Button>
            </div>
          }
        >
          <p className="mb-4 rounded-lg border border-warning-border bg-warning-soft p-3 text-sm">
            New day-tour and overnight bookings will be unavailable for these
            dates. Existing confirmed bookings stay unchanged. Both dates are
            included.
          </p>
          <form
            id={createFormId}
            className="space-y-4"
            noValidate
            onSubmit={submit}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Start date" required>
                <Input
                  type="date"
                  required
                  min={today}
                  value={startDate}
                  disabled={saving}
                  onChange={(event) => {
                    const nextStart = event.target.value;
                    setStartDate(nextStart);
                    setBookingConflicts([]);
                    if (blockedThrough < nextStart)
                      setBlockedThrough(nextStart);
                  }}
                />
              </Field>
              <Field label="Blocked through" required>
                <Input
                  type="date"
                  required
                  min={startDate || today}
                  value={blockedThrough}
                  disabled={saving}
                  onChange={(event) => {
                    setBlockedThrough(event.target.value);
                    setBookingConflicts([]);
                  }}
                />
              </Field>
            </div>
            <Field label="Reason (optional)">
              <Input
                maxLength={500}
                value={reason}
                disabled={saving}
                placeholder="e.g. Resort maintenance"
                onChange={(event) => setReason(event.target.value)}
              />
            </Field>
            {formError && (
              <p role="alert" className="m-0 text-sm text-destructive">
                {formError}
              </p>
            )}
            {bookingConflicts.length > 0 && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive-soft p-3 text-sm"
              >
                <p className="m-0 font-semibold">Overlapping bookings</p>
                <p className="mt-1 text-muted-foreground">
                  These existing reservations or inventory holds prevent the
                  selected dates from being blocked:
                </p>
                <ul className="mt-2 space-y-2 pl-5">
                  {bookingConflicts.map((conflict) => (
                    <li key={`${conflict.kind}-${conflict.reference}`}>
                      <span className="font-medium">
                        {conflictKind(conflict)} {conflict.reference}
                      </span>{" "}
                      <span className="text-muted-foreground">
                        ({conflictStatus(conflict.status)})
                      </span>
                      <span className="block text-muted-foreground">
                        {conflict.packageName} · {conflict.guestCount} guest
                        {conflict.guestCount === 1 ? "" : "s"} ·{" "}
                        {formatDate(conflict.startDate)} through{" "}
                        {formatDate(addDays(conflict.endDate, -1))}
                      </span>
                      {conflict.expiresAt && (
                        <span className="block text-muted-foreground">
                          Hold expires {formatDateTime(conflict.expiresAt)}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </form>
        </Dialog>
      )}

      {deactivateTarget && (
        <Dialog
          title="Reopen booking dates?"
          description="New bookings will be allowed again for this date range."
          onClose={() => (deactivating ? undefined : setDeactivateTarget(null))}
          footer={
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                disabled={deactivating}
                onClick={() => setDeactivateTarget(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                loading={deactivating}
                onClick={confirmDeactivate}
              >
                Reopen dates
              </Button>
            </div>
          }
        >
          <div className="flex gap-3 rounded-lg border border-warning-border bg-warning-soft p-3 text-sm">
            <Ban
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-warning"
              size={17}
            />
            <p className="m-0">
              {formatDate(deactivateTarget.startDate)} through{" "}
              {formatDate(inclusiveEnd(deactivateTarget))} will no longer block
              new bookings.
            </p>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}
