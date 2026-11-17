"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  ActionButton,
  ActionPill,
  Button,
  Card,
  DEFAULT_PAGE_SIZE,
  Input,
  Select,
  StatusBadge,
  statusTone,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePagination,
  TableRow,
  TruncatedText,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { createBookingViewCache } from "@/lib/bookings/booking-view-cache";
import type { UnifiedBookingItem } from "@/lib/bookings/types";
import { SkeletonBlock } from "./report-skeleton";

const statusLabels = {
  CONFIRMED: "Confirmed",
  CHECKED_IN: "Checked in",
  CHECKED_OUT: "Checked out",
  CANCELLED: "Cancelled",
  PENDING: "Pending",
  REJECTED: "Rejected",
};
const date = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeZone: "Asia/Manila",
});
function stayDate(value: string) {
  return date.format(new Date(`${value}T00:00:00+08:00`));
}
function money(value: string) {
  const [whole, cents = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${cents}`;
}

export function ReservationPaymentPicker({
  onSelect,
  refreshVersion,
}: {
  onSelect: (id: string, record: boolean) => void;
  refreshVersion: number;
}) {
  const { user } = useAuth();
  const canRecord = hasPermission(user, permissions.paymentsCreate);
  const [cache] = useState(createBookingViewCache);
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [outstandingOnly, setOutstandingOnly] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [rows, setRows] = useState<UnifiedBookingItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    cache.clear();
  }, [cache, refreshVersion, reload]);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void cache
      .read(
        {
          source: "RESERVATION",
          search: search || undefined,
          page: outstandingOnly ? 1 : page,
          limit: outstandingOnly ? 100 : pageSize,
        },
        outstandingOnly,
      )
      .then((result) => {
        if (cancelled) return;
        const candidates = result.data.filter(
          (item) => item.source === "RESERVATION" && item.reservationId,
        );
        const due = outstandingOnly
          ? candidates.filter(
              (item) =>
                item.balanceDue !== null &&
                BigInt(item.balanceDue.replace(".", "")) > BigInt(0),
            )
          : candidates;
        const count = outstandingOnly ? due.length : result.pagination.total;
        const lastPage = Math.max(1, Math.ceil(count / pageSize));
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setTotal(count);
        setRows(
          outstandingOnly
            ? due.slice((page - 1) * pageSize, page * pageSize)
            : due,
        );
      })
      .catch((caught: unknown) => {
        if (!cancelled)
          setError(
            caught instanceof ApiRequestError
              ? caught.status === 403
                ? "You do not have permission to browse reservations."
                : caught.message
              : "Reservations could not be loaded. Try again.",
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cache, search, outstandingOnly, page, pageSize, refreshVersion, reload]);

  return (
    <div className="space-y-4">
      <Card>
        <form
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_220px_auto_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(draft.trim());
          }}
        >
          <Input
            aria-label="Search reservations"
            placeholder="Booking reference, guest name or email"
            maxLength={150}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <Select
            aria-label="Payment balance"
            value={outstandingOnly ? "due" : "all"}
            onChange={(event) => {
              setPage(1);
              setOutstandingOnly(event.target.value === "due");
            }}
          >
            <option value="due">Outstanding balance</option>
            <option value="all">All reservations</option>
          </Select>
          <Button type="submit" disabled={loading} className="justify-center">
            Search
          </Button>
          <Button
            variant="ghost"
            className="justify-center"
            onClick={() => {
              setDraft("");
              setSearch("");
              setPage(1);
              setOutstandingOnly(true);
              setReload((value) => value + 1);
            }}
          >
            Clear
          </Button>
        </form>
      </Card>
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive-border bg-destructive-soft p-4 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setReload((value) => value + 1)}
          >
            Retry
          </Button>
        </div>
      )}
      <Card
        title="Reservation payments"
        action={
          <Button
            variant="secondary"
            size="sm"
            disabled={loading}
            onClick={() => setReload((value) => value + 1)}
          >
            Refresh
          </Button>
        }
      >
        <Table
          label="Reservations for payment"
          columns={[
            { width: 210 },
            { width: 190 },
            { width: 180 },
            { width: 120 },
            { width: 150 },
            { width: 185, fixed: true },
          ]}
        >
          <TableHeader>
            <TableRow>
              <TableHead>Booking</TableHead>
              <TableHead>Guest name</TableHead>
              <TableHead>Stay</TableHead>
              <TableHead>Status</TableHead>
              <TableHead numeric>Balance due</TableHead>
              <TableHead sticky>Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }, (_, index) => (
                <TableRow key={index}>
                  <TableCell colSpan={6}>
                    {index === 0 && (
                      <span role="status" className="sr-only">
                        Loading reservations…
                      </span>
                    )}
                    <SkeletonBlock className="my-2 h-6 w-full" />
                  </TableCell>
                </TableRow>
              ))
            ) : error || rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="py-10 text-center text-muted-foreground"
                >
                  {error
                    ? "Reservations are unavailable."
                    : outstandingOnly
                      ? "No reservations with an outstanding balance match your filters."
                      : "No reservations match your search."}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((item) => {
                const balance = item.balanceDue;
                const eligible =
                  canRecord &&
                  balance !== null &&
                  BigInt(balance.replace(".", "")) > BigInt(0) &&
                  (item.status === "CONFIRMED" || item.status === "CHECKED_IN");
                return (
                  <TableRow key={item.key}>
                    <TableCell>
                      <p className="font-semibold [overflow-wrap:anywhere]">
                        {item.reference}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        <TruncatedText>{item.package.name}</TruncatedText>
                      </p>
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">
                        <TruncatedText>
                          {`${item.contact.firstName} ${item.contact.lastName}`.trim()}
                        </TruncatedText>
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        <TruncatedText>
                          {item.contact.email ?? "No email"}
                        </TruncatedText>
                      </p>
                    </TableCell>
                    <TableCell>
                      <p>{stayDate(item.stay.startDate)}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {item.package.type === "OVERNIGHT"
                          ? `Until ${stayDate(item.stay.endDate)}`
                          : "Day tour"}
                      </p>
                    </TableCell>
                    <TableCell>
                      <StatusBadge tone={statusTone(item.status)}>
                        {statusLabels[item.status]}
                      </StatusBadge>
                    </TableCell>
                    <TableCell numeric className="font-semibold tabular-nums">
                      {balance === null ? "Unavailable" : money(balance)}
                    </TableCell>
                    <TableCell sticky>
                      <div className="flex items-center gap-2">
                        <ActionPill>
                          <ActionButton
                            action="view"
                            aria-label={`View payments for ${item.reference}`}
                            onClick={() => onSelect(item.reservationId!, false)}
                          >
                            View
                          </ActionButton>
                        </ActionPill>
                        {eligible && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => onSelect(item.reservationId!, true)}
                          >
                            Record payment
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
        {!loading && !error && (
          <TablePagination
            page={page}
            pageSize={pageSize}
            total={total}
            totalPages={Math.ceil(total / pageSize)}
            count={rows.length}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPage(1);
              setPageSize(size);
            }}
          />
        )}
      </Card>
    </div>
  );
}
