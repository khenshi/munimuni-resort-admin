import { TicketPercent } from "lucide-react";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui";
import type { VoucherPricing } from "@/lib/pricing/voucher-evidence";
function money(value: string) {
  const [whole, cents = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${cents.padEnd(2, "0")}`;
}
function date(value: string | null) {
  if (!value) return "Not dated";
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "Asia/Manila",
  }).format(new Date(`${value}T00:00:00+08:00`));
}
export function VoucherPricingEvidence({
  pricing,
}: {
  pricing: VoucherPricing | undefined;
}) {
  if (
    !pricing ||
    (pricing.voucher === undefined &&
      pricing.discountAmount === undefined &&
      pricing.discountAllocations === undefined)
  )
    return null;
  return (
    <section
      aria-label="Saved voucher evidence"
      className="mt-4 border-t border-border-soft pt-4 text-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold">Voucher discount</h3>
          {pricing.voucher ? (
            <>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-md bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary">
                  <TicketPercent size={14} aria-hidden="true" />
                  {pricing.voucher.code}
                </span>
                {pricing.voucher.applicationBasis === "PER_NIGHT" && (
                  <span className="text-xs text-muted-foreground">
                    Applied per charged night
                  </span>
                )}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Applies to{" "}
                {pricing.voucher.chargeScope === "PACKAGE_ONLY"
                  ? "package and entrance charges"
                  : "package, entrance, and eligible extras"}
                .
              </p>
            </>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">
              Discount recorded with this booking.
            </p>
          )}
        </div>
        {pricing.discountAmount !== undefined && (
          <div className="rounded-lg bg-background px-4 py-3 sm:text-right">
            <p className="text-xs text-muted-foreground">Discount applied</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {money(pricing.discountAmount)}
            </p>
          </div>
        )}
      </div>
      {!!pricing.discountAllocations?.length && (
        <div className="mt-4 border-t border-border-soft pt-2">
          <Table
            label="Discount breakdown"
            columns={[
              { width: 180 },
              { width: 140 },
              { width: 150 },
              { width: 130 },
            ]}
          >
            <TableHeader>
              <TableRow>
                <TableHead>Charge</TableHead>
                <TableHead>Date</TableHead>
                <TableHead align="right" numeric>
                  Eligible amount
                </TableHead>
                <TableHead align="right" numeric>
                  Discount
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pricing.discountAllocations.map((entry, index) => (
                <TableRow key={index}>
                  <TableCell>
                    {entry.type
                      ? {
                          PACKAGE: "Package",
                          ENTRANCE: "Entrance",
                          EXTRA: "Extra",
                        }[entry.type]
                      : "Booking charges"}
                  </TableCell>
                  <TableCell>{date(entry.date)}</TableCell>
                  <TableCell align="right" numeric>
                    {money(entry.eligibleAmount)}
                  </TableCell>
                  <TableCell align="right" numeric className="font-medium">
                    {money(entry.discountAmount)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}
