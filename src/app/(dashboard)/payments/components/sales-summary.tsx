import { Card } from "@/components/ui";
import type { RevenueSalesResponse } from "@/lib/revenue/types";
import { ReportMetric } from "./report-metric";

function money(value: string) {
  const negative = value.startsWith("-");
  const [whole, cents = "00"] = (negative ? value.slice(1) : value).split(".");
  return `${negative ? "-" : ""}\u20b1${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${cents}`;
}
export function SalesSummary({ sales }: { sales: RevenueSalesResponse }) {
  const missing = sales.legacyCompletedStaysWithoutSnapshot;
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Recognized sales reflect completed resort services. Collected payments
        may be received earlier or later. Retained cancellation fees are shown
        separately and are not included in the completed-service total.
      </p>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <ReportMetric
          primary
          label="Total Recognized Sales"
          value={money(sales.completedSales)}
          help="Booking sales plus rental sales recognized from completed stays during the selected period. Retained cancellation fees are reported separately."
          detail="Completed booking and rental services for the selected period."
        />
        <ReportMetric
          label="Completed Stays"
          value={String(sales.completedStayCount)}
          help="Checked-out stays with a saved sales snapshot in the selected period. Stays missing a snapshot are excluded."
        />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ReportMetric
          label="Gross Booking Sales"
          value={money(sales.bookingGrossSales)}
          help="Completed net booking sales plus saved voucher discounts, including extras and approved financial adjustments."
        />
        <ReportMetric
          label="Voucher Discounts"
          value={money(sales.bookingDiscounts)}
          help="Saved voucher discounts for completed stays. Reporting only; these are not collections, refunds or cash movements."
        />
        <ReportMetric
          label="Net Booking Sales"
          value={money(sales.bookingSales)}
          help="Completed net booking sales after saved voucher discounts."
        />
        <ReportMetric
          label="Rental Sales"
          value={money(sales.rentalSales)}
          help="Saved rental sales recognized with completed stays during the selected period."
        />
        <ReportMetric
          label="Retained Cancellation Fees"
          value={money(sales.retainedCancellationFees)}
          help="Fees retained on approved cancellations settled during the selected period. Separate from completed-service sales."
        />
        <ReportMetric
          label="Approved Cancellations"
          value={String(sales.cancellationCount)}
          help="Approved cancellation settlements recorded during the selected period."
        />
      </div>
      {sales.completedStayCount === 0 &&
        sales.cancellationCount === 0 &&
        missing === 0 && (
          <div className="rounded-xl border border-dashed border-border px-4 py-5">
            <p className="text-sm font-semibold">
              No completed sales in this period
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Try another date range. Collected payments can still appear in
              Overview before a stay is completed.
            </p>
          </div>
        )}
      {missing > 0 && (
        <Card title="Financial data notice">
          <p
            role="status"
            className="rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning"
          >
            {missing} completed stay{missing === 1 ? " is" : "s are"} missing an
            immutable sales snapshot and {missing === 1 ? "is" : "are"} excluded
            from totals.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            These totals may be incomplete. Review the affected completed stays
            before using this report for accounting.
          </p>
        </Card>
      )}
    </div>
  );
}
