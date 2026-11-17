"use client";

import { useRouter } from "next/navigation";
import { CalendarDays, Info } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { ReportMetric as OverviewMetric } from "./report-metric";
import {
  Button,
  Card,
  Input,
  Select,
  StatusBadge,
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/ui";
import type {
  RevenueSummaryResponse,
  RevenueTrendsResponse,
} from "@/lib/revenue/types";
import type { PaymentMethod } from "@/lib/payments/types";
import {
  groupTrendWeeks,
  overviewDateRange,
  type DatePreset,
} from "./overview-presentation";

export type OverviewFilters = {
  from: string;
  to: string;
  source: "ALL" | "BOOKING" | "EQUIPMENT_RENTAL";
  method: "" | PaymentMethod;
};
export type TrendGrouping = "DAY" | "WEEK" | "MONTH";
const sources = {
  ALL: "All sources",
  BOOKING: "Bookings",
  EQUIPMENT_RENTAL: "Equipment rentals",
};
const methods = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  E_WALLET: "E-wallet",
  CARD: "Card",
  OTHER: "Other",
};
function money(value: string) {
  const [whole, cents = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${cents}`;
}
function date(value: string, short = false) {
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
    ...(short ? {} : { year: "numeric" }),
  }).format(
    new Date(`${value.length === 7 ? value + "-01" : value}T00:00:00+08:00`),
  );
}

export function ReportFilters({
  draft,
  filters,
  onDraft,
  onPreset,
  onApply,
  onClear,
  formError,
  loading,
  salesOnly = false,
  extraControls,
  extraEdited = false,
}: {
  draft: OverviewFilters;
  filters: OverviewFilters;
  onDraft: (value: OverviewFilters) => void;
  onPreset: (preset: Exclude<DatePreset, "custom">) => void;
  onApply: (event: FormEvent) => void;
  onClear: () => void;
  formError: string | null;
  loading: boolean;
  salesOnly?: boolean;
  extraControls?: ReactNode;
  extraEdited?: boolean;
}) {
  const [preset, setPreset] = useState<DatePreset>(() => {
    for (const candidate of ["year", "month", "week", "today"] as const) {
      const range = overviewDateRange(candidate);
      if (draft.from === range.from && draft.to === range.to) return candidate;
    }
    return "custom";
  });
  const edited = JSON.stringify(draft) !== JSON.stringify(filters);
  const actions = (
    <>
      <Button
        type="button"
        variant="ghost"
        onClick={() => {
          setPreset("year");
          onClear();
        }}
      >
        Reset
      </Button>
      <Button type="submit" disabled={loading}>
        {loading ? "Loading…" : "Apply filters"}
      </Button>
    </>
  );
  return (
    <Card>
      <form onSubmit={onApply} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CalendarDays
              size={16}
              className="text-muted-foreground"
              aria-hidden="true"
            />
            Reporting period
          </h2>
          <div
            role="group"
            aria-label="Quick date range"
            className="flex flex-wrap gap-1.5"
          >
            {(
              [
                ["today", "Today"],
                ["week", "This Week"],
                ["month", "This Month"],
                ["year", "This Year"],
                ["custom", "Custom"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={preset === key}
                onClick={() => {
                  setPreset(key);
                  if (key !== "custom") onPreset(key);
                }}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-primary ${preset === key ? "border-primary/20 bg-primary-soft text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div
          className={`grid items-end gap-3 sm:grid-cols-2 ${salesOnly ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]" : extraControls ? "xl:grid-cols-4" : "xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]"}`}
        >
          <label className="flex min-w-0 flex-col gap-1.5 text-xs leading-5 font-medium text-muted-foreground">
            Start date
            <Input
              className="h-10 min-w-0"
              aria-label="From"
              type="date"
              value={draft.from}
              onChange={(e) => {
                setPreset("custom");
                onDraft({ ...draft, from: e.target.value });
              }}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-xs leading-5 font-medium text-muted-foreground">
            End date
            <Input
              className="h-10 min-w-0"
              aria-label="To"
              type="date"
              value={draft.to}
              min={draft.from || undefined}
              onChange={(e) => {
                setPreset("custom");
                onDraft({ ...draft, to: e.target.value });
              }}
            />
          </label>
          {!salesOnly && (
            <>
              <label className="flex min-w-0 flex-col gap-1.5 text-xs leading-5 font-medium text-muted-foreground">
                Source
                <Select
                  className="h-10 min-w-0"
                  aria-label="Source"
                  value={draft.source}
                  onChange={(e) =>
                    onDraft({
                      ...draft,
                      source: e.target.value as OverviewFilters["source"],
                    })
                  }
                >
                  {Object.entries(sources).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </Select>
              </label>
              <label className="flex min-w-0 flex-col gap-1.5 text-xs leading-5 font-medium text-muted-foreground">
                Payment method
                <Select
                  className="h-10 min-w-0"
                  aria-label="Method"
                  value={draft.method}
                  onChange={(e) =>
                    onDraft({
                      ...draft,
                      method: e.target.value as OverviewFilters["method"],
                    })
                  }
                >
                  <option value="">All payment methods</option>
                  {Object.entries(methods).map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </Select>
              </label>
            </>
          )}
          {!extraControls && (
            <div
              className={`flex h-10 shrink-0 items-center justify-end gap-2 sm:col-span-2 ${salesOnly ? "lg:col-span-1" : "xl:col-span-1"}`}
            >
              {actions}
            </div>
          )}
        </div>
        {extraControls}
        {formError && (
          <p role="alert" className="text-sm text-destructive">
            {formError}
          </p>
        )}
        {(extraControls || edited || extraEdited) && (
          <div
            className={`flex flex-wrap items-center justify-between gap-3 ${extraControls ? "border-t border-border-soft pt-3" : ""}`}
          >
            <p role="status" className="text-xs font-medium text-primary">
              {edited || extraEdited ? "Changes not applied" : ""}
            </p>
            {extraControls && (
              <div className="ml-auto flex shrink-0 items-center gap-2">
                {actions}
              </div>
            )}
          </div>
        )}
      </form>
    </Card>
  );
}

export function OverviewDisplay({
  draft,
  filters,
  onDraft,
  onPreset,
  onApply,
  onClear,
  formError,
  loading,
  error,
  retry,
  summary,
  trends,
  grouping,
  onGrouping,
}: {
  draft: OverviewFilters;
  filters: OverviewFilters;
  onDraft: (value: OverviewFilters) => void;
  onPreset: (preset: Exclude<DatePreset, "custom">) => void;
  onApply: (event: FormEvent) => void;
  onClear: () => void;
  formError: string | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
  summary?: RevenueSummaryResponse;
  trends?: RevenueTrendsResponse;
  grouping: TrendGrouping;
  onGrouping: (value: TrendGrouping) => void;
}) {
  const { user } = useAuth();
  const canReviewPayments = hasPermission(user, permissions.paymentsReview);
  const router = useRouter();
  const refundInfoId = useId();
  return (
    <div className="space-y-4">
      <ReportFilters
        draft={draft}
        filters={filters}
        onDraft={onDraft}
        onPreset={onPreset}
        onApply={onApply}
        onClear={onClear}
        formError={formError}
        loading={loading}
      />
      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-lg border border-destructive-border bg-destructive-soft p-3 text-sm text-destructive"
        >
          {error}
          <Button size="sm" variant="secondary" onClick={retry}>
            Retry
          </Button>
        </div>
      )}
      {loading && (
        <p role="status" className="py-6 text-sm text-muted-foreground">
          Loading collections...
        </p>
      )}
      {summary && trends && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <OverviewMetric
              label="Total Collected"
              value={money(summary.totals.moneyReceived)}
              help="Payments received during the selected period, before refunds."
            />
            <OverviewMetric
              label="Total Refunded"
              value={money(summary.totals.refundsPaid)}
              help="Refunds paid during the selected period."
            />
            <OverviewMetric
              primary
              label="Net Collections"
              value={money(summary.totals.netRevenue)}
              help="Payments received minus refunds paid during the selected period. The all-time figure includes all dates, sources, and methods."
              detail={`All-time net collected: ${money(summary.cumulative.netCollectedToDate)}`}
            />
            <OverviewMetric
              label="Transactions"
              value={String(
                summary.totals.paymentCount + summary.totals.refundCount,
              )}
              help="The number of recorded payments and refunds included in this report."
            />
          </div>
          <section
            aria-label="Pending guest refunds"
            className="flex flex-col gap-3 rounded-xl border border-border bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <div className="relative flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-semibold">Pending Guest Refunds</h3>
                {BigInt(
                  summary.cumulative.outstandingAgreedRefunds.replace(".", ""),
                ) > BigInt(0) && (
                  <StatusBadge tone="warning">Needs Review</StatusBadge>
                )}
                <span className="group relative inline-flex">
                  <button
                    type="button"
                    aria-label="About pending guest refunds"
                    aria-describedby={refundInfoId}
                    className="rounded text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <Info size={13} aria-hidden="true" />
                  </button>
                  <span
                    id={refundInfoId}
                    role="tooltip"
                    className="pointer-events-none absolute top-1/2 left-full z-20 ml-2 hidden w-64 max-w-[calc(100vw-4rem)] -translate-y-1/2 rounded-lg border border-border bg-surface p-2 text-xs text-foreground shadow-md group-focus-within:block group-hover:block"
                  >
                    Pending refunds cover all dates, sources, and payment
                    methods, regardless of the selected report filters.
                  </span>
                </span>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Approved refunds not yet recorded as fully paid.
              </p>
              {BigInt(
                summary.cumulative.outstandingAgreedRefunds.replace(".", ""),
              ) === BigInt(0) && (
                <p className="mt-1 text-xs text-muted-foreground">
                  No pending refunds
                </p>
              )}
            </div>
            <div className="flex items-center justify-between gap-4 sm:shrink-0 sm:justify-end">
              <div className="sm:text-right">
                <p className="text-[11px] text-muted-foreground">
                  All-time outstanding
                </p>
                <p className="mt-0.5 text-lg font-semibold tracking-tight tabular-nums">
                  {money(summary.cumulative.outstandingAgreedRefunds)}
                </p>
              </div>
              {canReviewPayments && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    router.push("/payment-management?view=refunds")
                  }
                >
                  Review Refunds
                </Button>
              )}
            </div>
          </section>
          {summary.totals.paymentCount + summary.totals.refundCount === 0 && (
            <div className="rounded-xl border border-dashed border-border px-4 py-5">
              <p className="text-sm font-semibold">
                No collections or refunds in this period
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try another date range or reset the filters to view this year.
              </p>
            </div>
          )}
          <div className="grid min-w-0 items-start gap-4 2xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
            <CollectionTrends
              trends={trends}
              grouping={grouping}
              onGrouping={onGrouping}
            />
            <div className="grid min-w-0 gap-4 lg:grid-cols-2 2xl:grid-cols-1">
              <CompactBreakdown
                title="By Source"
                rows={summary.bySource.map((row) => ({
                  ...row,
                  label: sources[row.source],
                }))}
              />
              <CompactBreakdown
                title="By Payment Method"
                rows={summary.byMethod.map((row) => ({
                  ...row,
                  label: methods[row.method],
                }))}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Updated{" "}
            {new Intl.DateTimeFormat("en-PH", {
              timeZone: "Asia/Manila",
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(summary.generatedAt))}
          </p>
        </>
      )}
    </div>
  );
}

type BreakdownRow = {
  label: string;
  moneyReceived: string;
  refundsPaid: string;
  netRevenue: string;
};
function CompactBreakdown({
  title,
  rows,
}: {
  title: string;
  rows: BreakdownRow[];
}) {
  const max = Math.max(1, ...rows.map((row) => Number(row.moneyReceived)));
  return (
    <Card title={title}>
      <p className="mb-3 text-xs text-muted-foreground">
        Bars compare total collected. All amounts are in PHP.
      </p>
      <div className="divide-y divide-border-soft">
        {rows.length ? (
          rows.map((row) => (
            <div key={row.label} className="py-3 first:pt-0 last:pb-0">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-sm">
                <span className="font-medium">{row.label}</span>
                <span className="font-semibold tabular-nums">
                  {money(row.moneyReceived)}
                </span>
              </div>
              <div
                aria-hidden="true"
                className="mb-2 h-1 rounded-full bg-background"
              >
                <div
                  className="h-1 rounded-full bg-primary/60"
                  style={{
                    width: `${Math.max(0, (Number(row.moneyReceived) / max) * 100)}%`,
                  }}
                />
              </div>
              <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span>
                  Refunded{" "}
                  <span className="tabular-nums text-foreground">
                    {money(row.refundsPaid)}
                  </span>
                </span>
                <span>
                  Net{" "}
                  <span className="tabular-nums text-foreground">
                    {money(row.netRevenue)}
                  </span>
                </span>
              </div>
            </div>
          ))
        ) : (
          <p className="py-3 text-xs text-muted-foreground">
            No records match the selected filters.
          </p>
        )}
      </div>
    </Card>
  );
}

function CollectionTrends({
  trends,
  grouping,
  onGrouping,
}: {
  trends: RevenueTrendsResponse;
  grouping: TrendGrouping;
  onGrouping: (value: TrendGrouping) => void;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const rows = grouping === "WEEK" ? groupTrendWeeks(trends.data) : trends.data;
  const max = Math.max(
    1,
    ...rows.flatMap((row) => [
      Number(row.moneyReceived),
      Number(row.refundsPaid),
    ]),
  );
  const width = Math.max(600, rows.length * 44 + 70);
  const slot = (width - 70) / Math.max(1, rows.length);
  const bar = Math.min(16, slot / 3);
  const period = (bucket: string) =>
    grouping === "WEEK"
      ? `Week of ${date(bucket)}`
      : grouping === "MONTH"
        ? new Intl.DateTimeFormat("en-PH", {
            month: "short",
            year: "numeric",
            timeZone: "Asia/Manila",
          }).format(new Date(`${bucket.slice(0, 7)}-01T00:00:00+08:00`))
        : date(bucket, true);
  const active = hovered === null ? null : rows[hovered];
  return (
    <Card
      title="Collection trends"
      className="min-w-0"
      action={
        <Select
          aria-label="Trend grouping"
          value={grouping}
          onChange={(e) => {
            setHovered(null);
            onGrouping(e.target.value as TrendGrouping);
          }}
        >
          <option value="DAY">Daily</option>
          <option value="WEEK">Weekly</option>
          <option value="MONTH">Monthly</option>
        </Select>
      }
    >
      <div className="mb-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-primary" />
          Collected
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-sm bg-foreground/40" />
          Refunded
        </span>
        <span>
          PHP
          {grouping === "WEEK"
            ? " | Weeks start Monday; totals cover selected dates only"
            : ""}
        </span>
      </div>
      {rows.length &&
      rows.some((row) => row.paymentCount + row.refundCount > 0) ? (
        <>
          <div
            className="min-h-7 text-xs text-muted-foreground"
            aria-live="polite"
          >
            {active
              ? `${period(active.bucket)} | Collected ${money(active.moneyReceived)} | Refunded ${money(active.refundsPaid)} | ${active.paymentCount + active.refundCount} transactions`
              : "Hover, focus, or tap a bar to see its amounts."}
          </div>
          <div className="overflow-x-auto">
            <svg
              role="img"
              aria-label={`${grouping === "DAY" ? "Daily" : grouping === "WEEK" ? "Weekly" : "Monthly"} collections and refunds in Philippine pesos`}
              viewBox={`0 0 ${width} 240`}
              style={{ minWidth: width }}
              className="h-60 w-full"
            >
              {[0, max / 2, max].map((value) => (
                <g key={value}>
                  <line
                    x1="60"
                    x2={width - 10}
                    y1={190 - (value / max) * 160}
                    y2={190 - (value / max) * 160}
                    stroke="var(--color-border)"
                  />
                  <text
                    x="52"
                    y={194 - (value / max) * 160}
                    textAnchor="end"
                    fontSize="11"
                    fill="var(--color-muted-foreground)"
                  >
                    {new Intl.NumberFormat("en-PH", {
                      notation: "compact",
                      maximumFractionDigits: 1,
                    }).format(value)}
                  </text>
                </g>
              ))}
              {rows.map((row, index) => (
                <g
                  key={row.bucket}
                  tabIndex={0}
                  role="graphics-symbol"
                  aria-label={`${period(row.bucket)}: Collected ${money(row.moneyReceived)}, refunded ${money(row.refundsPaid)}`}
                  onMouseEnter={() => setHovered(index)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(index)}
                  onBlur={() => setHovered(null)}
                  onClick={() => setHovered(index)}
                >
                  <title>
                    {period(row.bucket)}: Collected {money(row.moneyReceived)},
                    refunded {money(row.refundsPaid)}
                  </title>
                  <rect
                    x={60 + index * slot + slot / 2 - bar}
                    y={190 - (Number(row.moneyReceived) / max) * 160}
                    width={bar - 2}
                    height={Math.max(
                      0,
                      (Number(row.moneyReceived) / max) * 160,
                    )}
                    rx="2"
                    fill="var(--color-primary)"
                  />
                  <rect
                    x={60 + index * slot + slot / 2}
                    y={190 - (Number(row.refundsPaid) / max) * 160}
                    width={bar - 2}
                    height={Math.max(0, (Number(row.refundsPaid) / max) * 160)}
                    rx="2"
                    fill="var(--color-foreground)"
                    opacity="0.4"
                  />
                  <rect
                    x={60 + index * slot}
                    y="25"
                    width={slot}
                    height="170"
                    fill="transparent"
                  />
                  <text
                    x={60 + index * slot + slot / 2}
                    y="213"
                    fontSize="10"
                    textAnchor="middle"
                    fill="var(--color-muted-foreground)"
                  >
                    {date(row.bucket, true)}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        </>
      ) : (
        <p className="py-8 text-center text-sm text-muted-foreground">
          No collections or refunds to chart. Try a different reporting period.
        </p>
      )}
      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-semibold text-primary">
          View exact trend values
        </summary>
        <div
          className={`mt-3 ${grouping === "MONTH" ? "overflow-x-auto" : "max-h-80 overflow-auto"}`}
        >
          <Table label="Revenue trends">
            <TableHeader>
              <TableRow>
                <TableHead>Period</TableHead>
                <TableHead numeric>Collected</TableHead>
                <TableHead numeric>Refunded</TableHead>
                <TableHead numeric>Net collections</TableHead>
                <TableHead numeric>Transactions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length ? (
                rows.map((row) => (
                  <TableRow key={row.bucket}>
                    <TableCell>{period(row.bucket)}</TableCell>
                    <TableCell numeric>{money(row.moneyReceived)}</TableCell>
                    <TableCell numeric>{money(row.refundsPaid)}</TableCell>
                    <TableCell numeric>{money(row.netRevenue)}</TableCell>
                    <TableCell numeric>
                      {row.paymentCount + row.refundCount}
                    </TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={5}>No records for this period.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </details>
    </Card>
  );
}
