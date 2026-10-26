import type { RevenueTrendsResponse } from "@/lib/revenue/types";
export type DatePreset = "today" | "week" | "month" | "year" | "custom";
export function overviewDateRange(
  preset: Exclude<DatePreset, "custom">,
  now = new Date(),
) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  const start = new Date(`${today}T00:00:00Z`);
  if (preset === "year") start.setUTCMonth(0, 1);
  if (preset === "month") start.setUTCDate(1);
  if (preset === "week")
    start.setUTCDate(start.getUTCDate() - ((start.getUTCDay() + 6) % 7));
  return { from: start.toISOString().slice(0, 10), to: today };
}
function cents(value: string) {
  return BigInt(value.replace(".", ""));
}
function decimal(value: bigint) {
  const negative = value < BigInt(0);
  const absolute = negative ? -value : value;
  return `${negative ? "-" : ""}${absolute / BigInt(100)}.${String(absolute % BigInt(100)).padStart(2, "0")}`;
}
/** Presentation-only grouping of the server's daily rows. No report totals are recomputed. */
export function groupTrendWeeks(
  rows: RevenueTrendsResponse["data"],
): RevenueTrendsResponse["data"] {
  const weeks = new Map<string, RevenueTrendsResponse["data"][number]>();
  for (const row of rows) {
    const monday = new Date(`${row.bucket.slice(0, 10)}T00:00:00Z`);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const bucket = monday.toISOString().slice(0, 10);
    const previous = weeks.get(bucket);
    weeks.set(
      bucket,
      previous
        ? {
            bucket,
            moneyReceived: decimal(
              cents(previous.moneyReceived) + cents(row.moneyReceived),
            ),
            refundsPaid: decimal(
              cents(previous.refundsPaid) + cents(row.refundsPaid),
            ),
            netRevenue: decimal(
              cents(previous.netRevenue) + cents(row.netRevenue),
            ),
            paymentCount: previous.paymentCount + row.paymentCount,
            refundCount: previous.refundCount + row.refundCount,
          }
        : { ...row, bucket },
    );
  }
  return [...weeks.values()].sort((a, b) => a.bucket.localeCompare(b.bucket));
}
