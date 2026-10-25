"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { SalesSummary } from "./sales-summary";
import {
  OverviewDisplay,
  ReportFilters,
  type TrendGrouping,
} from "./overview-display";
import { overviewDateRange, type DatePreset } from "./overview-presentation";
import { useAuth } from "@/components/auth/auth-provider";
import {
  Button,
  Card,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  getRevenueSales,
  getRevenueSummary,
  getRevenueTrends,
} from "@/lib/revenue/revenue-api";
import type {
  RevenueSalesResponse,
  RevenueSourceFilter,
  RevenueSummaryResponse,
  RevenueTrendsResponse,
} from "@/lib/revenue/types";
import type { PaymentMethod } from "@/lib/payments/types";

type RevenueFilters = {
  from: string;
  to: string;
  source: RevenueSourceFilter;
  method: "" | PaymentMethod;
};

type RevenueSnapshot = {
  summary: RevenueSummaryResponse;
  trends: RevenueTrendsResponse;
  sales: RevenueSalesResponse;
};

const sourceLabels: Record<RevenueSourceFilter, string> = {
  ALL: "All sources",
  BOOKING: "Bookings",
  EQUIPMENT_RENTAL: "Equipment rentals",
};

const methodLabels: Record<PaymentMethod, string> = {
  CASH: "Cash",
  BANK_TRANSFER: "Bank transfer",
  E_WALLET: "E-wallet",
  CARD: "Card",
  OTHER: "Other",
};

function money(value: string): string {
  const negative = value.startsWith("-");
  const absolute = negative ? value.slice(1) : value;
  const [whole, decimals = "00"] = absolute.split(".");
  return `${negative ? "−" : ""}₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}

function date(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "Asia/Manila",
  }).format(new Date(`${value}T00:00:00+08:00`));
}

function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Revenue reporting could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to view revenue reporting.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "Revenue reporting is temporarily unavailable while the ledger is being completed.";
  return error.message;
}

function queryFor(filters: RevenueFilters) {
  return {
    ...(filters.from && { from: filters.from }),
    ...(filters.to && { to: filters.to }),
    ...(filters.source !== "ALL" && { source: filters.source }),
    ...(filters.method && { method: filters.method }),
  };
}

export function RevenueOverview({
  section = "all",
}: {
  section?: "overview" | "sales" | "all";
}) {
  const { user } = useAuth();
  const canRead = hasPermission(user, permissions.revenueRead);
  const [filters, setFilters] = useState<RevenueFilters>({
    ...(section !== "all" ? overviewDateRange("year") : { from: "", to: "" }),
    source: "ALL",
    method: "",
  });
  const [draft, setDraft] = useState(filters);
  const [groupBy, setGroupBy] = useState<TrendGrouping>(
    section === "overview" ? "MONTH" : "DAY",
  );
  const [snapshot, setSnapshot] = useState<RevenueSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const requestSequence = useRef(0);

  const load = useCallback(async () => {
    if (!canRead) return;
    const request = ++requestSequence.current;
    setLoading(true);
    setError(null);
    setSnapshot(null);
    try {
      const query = queryFor(filters);
      const [summary, trends, sales] = await Promise.all([
        getRevenueSummary(query),
        getRevenueTrends({
          ...query,
          groupBy: groupBy === "WEEK" ? "DAY" : groupBy,
        }),
        getRevenueSales({
          ...(filters.from && { from: filters.from }),
          ...(filters.to && { to: filters.to }),
        }),
      ]);
      if (request !== requestSequence.current) return;
      setSnapshot({ summary, trends, sales });
    } catch (caught) {
      if (request === requestSequence.current) {
        setSnapshot(null);
        setError(errorMessage(caught));
      }
    } finally {
      if (request === requestSequence.current) setLoading(false);
    }
  }, [canRead, filters, groupBy]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!canRead) return null;

  function apply(event: FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (Boolean(draft.from) !== Boolean(draft.to)) {
      setFormError("Choose both a start and end date, or leave both blank.");
      return;
    }
    if (draft.from && draft.to && draft.from > draft.to) {
      setFormError("End date must be on or after start date.");
      return;
    }
    if (
      draft.from &&
      draft.to &&
      (Date.parse(`${draft.to}T00:00:00Z`) -
        Date.parse(`${draft.from}T00:00:00Z`)) /
        86400000 >=
        366
    ) {
      setFormError("Use a date range shorter than 366 days.");
      return;
    }
    setFilters(draft);
  }

  function clear() {
    const next = {
      from: "",
      to: "",
      source: "ALL" as const,
      method: "" as const,
    };
    setDraft(next);
    setFilters(next);
    setFormError(null);
  }

  if (["overview", "sales"].includes(section)) {
    function preset(value: Exclude<DatePreset, "custom">) {
      const next = { ...draft, ...overviewDateRange(value) };
      setDraft(next);
      setFilters(next);
      setFormError(null);
    }
    if (section === "sales")
      return (
        <div className="space-y-4">
          <ReportFilters
            salesOnly
            draft={draft}
            filters={filters}
            onDraft={setDraft}
            onPreset={preset}
            onApply={apply}
            onClear={() => {
              const next = {
                ...overviewDateRange("year"),
                source: "ALL" as const,
                method: "" as const,
              };
              setDraft(next);
              setFilters(next);
              setFormError(null);
            }}
            formError={formError}
            loading={loading}
          />
          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive-border bg-destructive-soft px-4 py-3 text-sm text-destructive"
            >
              <span>{error}</span>
              <Button size="sm" variant="secondary" onClick={() => void load()}>
                Retry
              </Button>
            </div>
          )}
          {loading && (
            <p role="status" className="py-6 text-sm text-muted-foreground">
              Loading sales summary...
            </p>
          )}
          {snapshot && <SalesSummary sales={snapshot.sales} />}
        </div>
      );
    return (
      <OverviewDisplay
        draft={draft}
        filters={filters}
        onDraft={setDraft}
        onPreset={preset}
        onApply={apply}
        onClear={() => {
          const next = {
            ...overviewDateRange("year"),
            source: "ALL" as const,
            method: "" as const,
          };
          setDraft(next);
          setFilters(next);
          setFormError(null);
        }}
        formError={formError}
        loading={loading}
        error={error}
        retry={() => void load()}
        summary={snapshot?.summary}
        trends={snapshot?.trends}
        grouping={groupBy}
        onGrouping={(value) => {
          setSnapshot(null);
          setGroupBy(value);
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <Card title={section === "sales" ? "Sales period" : "Report filters"}>
        <p className="mb-4 text-sm text-muted-foreground">
          {section === "sales"
            ? "Dates apply to completed services and approved cancellation settlements. Source and payment-method filters do not apply."
            : "View cash received and refunded during the selected period. Net cash is payments received less refunds paid."}
        </p>
        <form onSubmit={apply} className="space-y-3">
          <div
            className={`grid items-end gap-3 sm:grid-cols-2 ${section === "sales" ? "lg:grid-cols-[1fr_1fr_auto]" : "xl:grid-cols-5"}`}
          >
            <label className="space-y-1.5 text-xs font-semibold text-muted-foreground">
              Start date
              <Input
                aria-label="From"
                type="date"
                value={draft.from}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    from: event.target.value,
                  }))
                }
              />
            </label>
            <label className="space-y-1.5 text-xs font-semibold text-muted-foreground">
              End date
              <Input
                aria-label="To"
                type="date"
                min={draft.from || undefined}
                value={draft.to}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    to: event.target.value,
                  }))
                }
              />
            </label>
            {section !== "sales" && (
              <>
                <Select
                  aria-label="Source"
                  value={draft.source}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      source: event.target.value as RevenueSourceFilter,
                    }))
                  }
                >
                  {Object.entries(sourceLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label="Method"
                  value={draft.method}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      method: event.target.value as RevenueFilters["method"],
                    }))
                  }
                >
                  <option value="">All methods</option>
                  {Object.entries(methodLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </Select>
              </>
            )}
            <div className="flex gap-2">
              <Button type="submit" disabled={loading}>
                {loading ? "Loading…" : "Apply"}
              </Button>
              <Button type="button" variant="ghost" onClick={clear}>
                Clear
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {section !== "sales" && (
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">Trend grouping</span>
                <Select
                  aria-label="Trend grouping"
                  value={groupBy}
                  onChange={(event) =>
                    setGroupBy(event.target.value as "DAY" | "MONTH")
                  }
                >
                  <option value="DAY">Daily</option>
                  <option value="MONTH">Monthly</option>
                </Select>
              </label>
            )}
            {snapshot && (
              <span className="text-xs text-muted-foreground">
                {date(
                  section === "sales"
                    ? snapshot.sales.filters.from
                    : snapshot.summary.filters.from,
                )}{" "}
                –{" "}
                {date(
                  section === "sales"
                    ? snapshot.sales.filters.to
                    : snapshot.summary.filters.to,
                )}{" "}
                · Generated{" "}
                {dateTime(
                  section === "sales"
                    ? snapshot.sales.generatedAt
                    : snapshot.summary.generatedAt,
                )}
              </span>
            )}
          </div>
          {formError && (
            <p role="alert" className="text-sm text-destructive">
              {formError}
            </p>
          )}
        </form>
      </Card>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive-border bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      {loading && !snapshot && (
        <Card>
          <p role="status" className="py-8 text-sm text-muted-foreground">
            Loading revenue overview…
          </p>
        </Card>
      )}
      {snapshot && (
        <RevenueSnapshotView snapshot={snapshot} section={section} />
      )}
    </div>
  );
}

function RevenueSnapshotView({
  snapshot,
  section,
}: {
  snapshot: RevenueSnapshot;
  section: "overview" | "sales" | "all";
}) {
  const { summary, trends, sales } = snapshot;
  return (
    <>
      {section !== "sales" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Metric
            label="Payments received"
            value={money(summary.totals.moneyReceived)}
          />
          <Metric
            label="Refunds paid"
            value={money(summary.totals.refundsPaid)}
          />
          <Metric label="Net cash" value={money(summary.totals.netRevenue)} />
          <Metric
            label="Total transactions"
            value={String(
              summary.totals.paymentCount + summary.totals.refundCount,
            )}
          />
        </div>
      )}
      {section !== "overview" && <SalesSummary sales={sales} />}
      {section !== "sales" && (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <BreakdownCard
              title="By source"
              headers={["Source", "Received", "Refunds", "Net cash"]}
              rows={summary.bySource.map((item) => [
                sourceLabels[item.source],
                money(item.moneyReceived),
                money(item.refundsPaid),
                money(item.netRevenue),
              ])}
            />
            <BreakdownCard
              title="By payment method"
              headers={["Method", "Received", "Refunds", "Net cash"]}
              rows={summary.byMethod.map((item) => [
                methodLabels[item.method],
                money(item.moneyReceived),
                money(item.refundsPaid),
                money(item.netRevenue),
              ])}
            />
          </div>
          <Card
            title={`${trends.groupBy === "DAY" ? "Daily" : "Monthly"} cash trends`}
          >
            {trends.data.length ? (
              <>
                <CashTrendChart trends={trends} />
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-semibold text-primary">
                    View exact trend values
                  </summary>
                  <div className="mt-3 max-h-[28rem] overflow-auto">
                    <Table
                      label="Revenue trends"
                      columns={[
                        { width: 150 },
                        { width: 150 },
                        { width: 150 },
                        { width: 150 },
                        { width: 160, fixed: true },
                      ]}
                    >
                      <TableHeader>
                        <TableRow>
                          <TableHead>Period</TableHead>
                          <TableHead numeric>Received</TableHead>
                          <TableHead numeric>Refunds</TableHead>
                          <TableHead numeric>Net</TableHead>
                          <TableHead numeric sticky>
                            Transactions
                          </TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {trends.data.map((item) => (
                          <TableRow key={item.bucket}>
                            <TableCell>{item.bucket}</TableCell>
                            <TableCell numeric>
                              {money(item.moneyReceived)}
                            </TableCell>
                            <TableCell numeric>
                              {money(item.refundsPaid)}
                            </TableCell>
                            <TableCell numeric>
                              {money(item.netRevenue)}
                            </TableCell>
                            <TableCell numeric sticky>
                              {item.paymentCount} receipts · {item.refundCount}{" "}
                              refunds
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </details>
              </>
            ) : (
              <p className="py-6 text-sm text-muted-foreground">
                No trend data for the selected range.
              </p>
            )}
          </Card>
        </>
      )}
    </>
  );
}

function BreakdownCard({
  title,
  headers,
  rows,
}: {
  title: string;
  headers: [string, string, string, string];
  rows: Array<[string, string, string, string]>;
}) {
  return (
    <Card title={title}>
      <Table
        label={title}
        columns={[
          { width: 180 },
          { width: 130 },
          { width: 130 },
          { width: 130, fixed: true },
        ]}
      >
        <TableHeader>
          <TableRow>
            <TableHead>{headers[0]}</TableHead>
            <TableHead numeric>{headers[1]}</TableHead>
            <TableHead numeric>{headers[2]}</TableHead>
            <TableHead numeric sticky>
              {headers[3]}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length ? (
            rows.map((row) => (
              <TableRow key={row[0]}>
                <TableCell>{row[0]}</TableCell>
                <TableCell numeric>{row[1]}</TableCell>
                <TableCell numeric>{row[2]}</TableCell>
                <TableCell numeric sticky>
                  {row[3]}
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={4} className="py-6 text-muted-foreground">
                No data for the selected range.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </Card>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-3">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-bold tabular-nums">{value}</p>
    </div>
  );
}

function CashTrendChart({ trends }: { trends: RevenueTrendsResponse }) {
  const series = [
    {
      key: "moneyReceived",
      label: "Payments received",
      color: "var(--color-primary)",
    },
    {
      key: "refundsPaid",
      label: "Refunds paid",
      color: "var(--color-warning)",
    },
    { key: "netRevenue", label: "Net cash", color: "var(--color-foreground)" },
  ] as const;
  const values = trends.data.flatMap((item) =>
    series.map((line) => Number(item[line.key])),
  );
  const low = Math.min(0, ...values);
  const high = Math.max(1, ...values);
  const y = (value: number) => 190 - ((value - low) / (high - low)) * 160;
  const x = (index: number) =>
    70 + (index * 600) / Math.max(1, trends.data.length - 1);
  return (
    <figure className="mt-2">
      <figcaption className="mb-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
        {series.map((line) => (
          <span key={line.key} className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ background: line.color }}
            />
            {line.label}
          </span>
        ))}
      </figcaption>
      <div className="overflow-x-auto">
        <svg
          role="img"
          aria-label={`${trends.groupBy === "DAY" ? "Daily" : "Monthly"} cash trends in Philippine pesos. Exact amounts are available in View exact trend values.`}
          viewBox="0 0 720 240"
          className="h-auto w-full min-w-[480px]"
        >
          {[low, (low + high) / 2, high].map((value) => (
            <g key={value}>
              <line
                x1="70"
                x2="680"
                y1={y(value)}
                y2={y(value)}
                stroke="var(--color-border)"
              />
              <text
                x="62"
                y={y(value) + 4}
                textAnchor="end"
                fill="var(--color-muted-foreground)"
                fontSize="11"
              >
                {new Intl.NumberFormat("en-PH", {
                  notation: "compact",
                  maximumFractionDigits: 1,
                }).format(value)}
              </text>
            </g>
          ))}
          {series.map((line) => (
            <g key={line.key}>
              <polyline
                fill="none"
                stroke={line.color}
                strokeWidth="2.5"
                points={trends.data
                  .map(
                    (item, index) => `${x(index)},${y(Number(item[line.key]))}`,
                  )
                  .join(" ")}
              />
              {trends.data.map((item, index) => (
                <circle
                  key={item.bucket}
                  cx={x(index)}
                  cy={y(Number(item[line.key]))}
                  r="3"
                  fill={line.color}
                >
                  <title>
                    {item.bucket}: {line.label} {money(item[line.key])}
                  </title>
                </circle>
              ))}
            </g>
          ))}
          <text
            x="70"
            y="222"
            fill="var(--color-muted-foreground)"
            fontSize="11"
          >
            {trends.data[0]?.bucket}
          </text>
          <text
            x="680"
            y="222"
            textAnchor="end"
            fill="var(--color-muted-foreground)"
            fontSize="11"
          >
            {trends.data.length > 1
              ? trends.data[trends.data.length - 1]?.bucket
              : ""}
          </text>
        </svg>
      </div>
    </figure>
  );
}
