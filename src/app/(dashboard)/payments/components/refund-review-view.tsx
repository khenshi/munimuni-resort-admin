"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { ApiRequestError } from "@/lib/api";
import { getRevenueSummary } from "@/lib/revenue/revenue-api";
import {
  loadRefundReview,
  refundReviewStatus,
  type RefundReviewRow,
} from "@/lib/payments/refund-review";
import {
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  StatusBadge,
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  TablePagination,
  DEFAULT_PAGE_SIZE,
} from "@/components/ui";

function money(value: string) {
  const negative = value.startsWith("-");
  const [whole, cents = "00"] = (negative ? value.slice(1) : value).split(".");
  return `${negative ? "-" : ""}\u20b1${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${cents}`;
}
function badge(row: RefundReviewRow) {
  const status = refundReviewStatus(row);
  return (
    <StatusBadge
      tone={
        status === "Fully Refunded"
          ? "success"
          : status === "Needs Review"
            ? "danger"
            : "warning"
      }
    >
      {status}
    </StatusBadge>
  );
}
export function RefundReviewView() {
  const { user } = useAuth();
  const canList = hasPermission(user, permissions.reservationsReviewRequests);
  const canRead = hasPermission(user, permissions.reservationsRead);
  const canReadPayments = hasPermission(user, permissions.paymentsRead);
  const canReadRevenue = hasPermission(user, permissions.revenueRead);
  const [rows, setRows] = useState<RefundReviewRow[]>([]);
  const [loading, setLoading] = useState(canList);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState<{ amount: string; asOf: string } | null>(
    null,
  );
  const [summaryUnavailable, setSummaryUnavailable] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("OUTSTANDING");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_PAGE_SIZE);
  const sequence = useRef(0);
  const load = useCallback(async () => {
    if (!canList) return;
    const request = ++sequence.current;
    const current = () => sequence.current === request;
    setLoading(true);
    setError(null);
    setRows([]);
    setTotal(null);
    setSummaryUnavailable(false);
    const summary = canReadRevenue
      ? getRevenueSummary()
          .then((result) => {
            if (current())
              setTotal({
                amount: result.cumulative.outstandingAgreedRefunds,
                asOf: result.cumulative.asOf,
              });
          })
          .catch(() => {
            if (current()) setSummaryUnavailable(true);
          })
      : Promise.resolve();
    try {
      const result = await loadRefundReview(canRead, current);
      if (current()) {
        setRows(result);
        setPage(1);
      }
    } catch (caught) {
      if (current())
        setError(
          caught instanceof ApiRequestError && caught.status === 403
            ? "You do not have permission to view refund settlements."
            : "Refund obligations could not be fully loaded. Please try again.",
        );
    } finally {
      await summary;
      if (current()) setLoading(false);
    }
  }, [canList, canRead, canReadRevenue]);
  useEffect(() => {
    const currentSequence = sequence;
    void load();
    return () => {
      currentSequence.current++;
    };
  }, [load]);
  useEffect(() => {
    const refresh = () => {
      void load();
    };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [load]);
  if (!canList)
    return (
      <Card>
        <EmptyState
          title="Refund details unavailable with your access"
          description="Viewing these settlements requires booking-change review permission. Your existing booking and payment permissions remain unchanged."
        />
      </Card>
    );
  const term = search.trim().toLocaleLowerCase();
  const filtered = rows.filter((row) => {
    const state = refundReviewStatus(row);
    return (
      (status === "ALL" ||
        (status === "OUTSTANDING"
          ? state !== "Fully Refunded"
          : state === status)) &&
      (!term ||
        [row.guestName, row.bookingReference].some((value) =>
          value?.toLocaleLowerCase().includes(term),
        ))
    );
  });
  const visible = filtered.slice((page - 1) * limit, page * limit);
  const pending = rows.filter(
    (row) => refundReviewStatus(row) !== "Fully Refunded",
  ).length;
  function actions(row: RefundReviewRow) {
    return (
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold text-primary">
        {canRead && (
          <Link
            href={`/bookings?reservationId=${encodeURIComponent(row.reservationId)}`}
            className="underline-offset-2 hover:underline"
          >
            View Booking
          </Link>
        )}
        {canReadPayments && (
          <Link
            href={`/payments?view=ledger&reservationId=${encodeURIComponent(row.reservationId)}`}
            className="underline-offset-2 hover:underline"
          >
            Reservation payments
          </Link>
        )}
      </div>
    );
  }
  function details(row: RefundReviewRow) {
    return (
      <>
        <p className="text-xs text-muted-foreground">
          {row.reason || "No refund reason recorded."}
        </p>
        {row.checkedOut && (
          <p className="mt-1 text-xs text-warning">
            Checked out: recording refund payouts is closed.
          </p>
        )}
      </>
    );
  }
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Verify whether the guest has already received the refund before
        recording another payment.
      </p>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-muted-foreground">
              Pending refund obligations
            </p>
            <p className="mt-1 text-lg font-semibold">
              {loading ? (
                <span
                  role="status"
                  className="inline-flex items-center gap-1.5 text-sm"
                >
                  <LoaderCircle
                    aria-hidden="true"
                    size={16}
                    className="animate-spin motion-reduce:animate-none"
                  />
                  Loading refund obligations…
                </span>
              ) : error ? (
                "Unavailable"
              ) : (
                `${pending} obligation${pending === 1 ? "" : "s"}`
              )}
            </p>
            {total && (
              <p className="mt-1 text-sm">
                {money(total.amount)} outstanding across all dates, sources, and
                payment methods.
              </p>
            )}
            {total && (
              <p className="mt-1 text-xs text-muted-foreground">
                As of{" "}
                {new Intl.DateTimeFormat("en-PH", {
                  timeZone: "Asia/Manila",
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(total.asOf))}
              </p>
            )}
            {summaryUnavailable && (
              <p className="mt-1 text-xs text-muted-foreground">
                Outstanding total unavailable. Settlement amounts below remain
                as recorded.
              </p>
            )}
          </div>
          <Button
            size="sm"
            variant="secondary"
            disabled={loading}
            onClick={() => void load()}
          >
            Refresh
          </Button>
        </div>
      </Card>
      <Card>
        <div className="grid items-end gap-3 sm:grid-cols-[2fr_1fr]">
          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            Search refunds
            <Input
              type="search"
              value={search}
              disabled={!canRead}
              placeholder={
                canRead
                  ? "Guest name or booking reference"
                  : "Booking read access required to search"
              }
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-muted-foreground">
            Refund status
            <Select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="OUTSTANDING">Outstanding refunds</option>
              <option value="ALL">All refund obligations</option>
              {[
                "Pending",
                "Partially Refunded",
                "Fully Refunded",
                "Needs Review",
              ].map((value) => (
                <option key={value}>{value}</option>
              ))}
            </Select>
          </label>
        </div>
      </Card>
      {!canRead && (
        <p className="text-xs text-muted-foreground">
          Guest names and booking references require booking read permission.
          Settlement values remain available.
        </p>
      )}
      {rows.some((row) => row.detailsUnavailable) && (
        <p role="status" className="text-sm text-warning">
          Some guest names and booking references could not be loaded and cannot
          be searched. Refresh to retry; settlement amounts have not been
          replaced.
        </p>
      )}
      {error ? (
        <Card>
          <div role="alert">
            <p className="text-sm text-destructive">{error}</p>
            <Button className="mt-3" size="sm" onClick={() => void load()}>
              Retry
            </Button>
          </div>
        </Card>
      ) : loading ? (
        <Card>
          <p role="status" className="py-6 text-sm text-muted-foreground">
            Loading refund obligations...
          </p>
        </Card>
      ) : !filtered.length ? (
        <Card>
          <EmptyState
            title={
              search || status !== "OUTSTANDING"
                ? "No matching refund obligations"
                : "No outstanding refund obligations"
            }
            description="Try another search or status filter, or refresh to check for updates."
          />
        </Card>
      ) : (
        <>
          <div className="hidden md:block">
            <Card title="Refund obligations">
              <Table
                label="Refund obligations"
                columns={[
                  { width: 200 },
                  { width: 130 },
                  { width: 140 },
                  { width: 140 },
                  { width: 260 },
                  { width: 150 },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Guest / booking</TableHead>
                    <TableHead numeric>Agreed refund</TableHead>
                    <TableHead numeric>Already refunded</TableHead>
                    <TableHead numeric>Remaining balance</TableHead>
                    <TableHead>Refund status / reason</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <p className="font-medium">
                          {row.guestName || "Guest name unavailable"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {row.bookingReference ||
                            "Booking reference unavailable"}
                        </p>
                      </TableCell>
                      <TableCell numeric>{money(row.agreedAmount)}</TableCell>
                      <TableCell numeric>{money(row.refundedAmount)}</TableCell>
                      <TableCell numeric className="font-semibold">
                        {money(row.remainingAmount)}
                      </TableCell>
                      <TableCell>
                        <div className="mb-2">{badge(row)}</div>
                        {details(row)}
                      </TableCell>
                      <TableCell>{actions(row)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </div>
          <div className="space-y-3 md:hidden">
            {visible.map((row) => (
              <Card key={row.id}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">
                      {row.guestName || "Guest name unavailable"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {row.bookingReference || "Booking reference unavailable"}
                    </p>
                  </div>
                  {badge(row)}
                </div>
                <dl className="mb-3 grid grid-cols-2 gap-3 text-sm">
                  {[
                    ["Agreed refund", row.agreedAmount],
                    ["Already refunded", row.refundedAmount],
                    ["Remaining balance", row.remainingAmount],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-muted-foreground">{label}</dt>
                      <dd className="mt-1 font-semibold tabular-nums">
                        {money(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
                {details(row)}
                <div className="mt-3">{actions(row)}</div>
              </Card>
            ))}
          </div>
          <TablePagination
            page={page}
            pageSize={limit}
            total={filtered.length}
            totalPages={Math.ceil(filtered.length / limit)}
            count={visible.length}
            onPageChange={setPage}
            onPageSizeChange={(value) => {
              setLimit(value);
              setPage(1);
            }}
          />
        </>
      )}
    </div>
  );
}
