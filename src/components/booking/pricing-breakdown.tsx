import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "@/components/ui";
import type { PricingBreakdown } from "@/lib/pricing/types";

function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}

function dateLabel(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "Asia/Manila",
  }).format(new Date(`${value}T00:00:00+08:00`));
}

function unitLabel(unit: PricingBreakdown[number]["unit"]): string {
  return {
    PER_PACKAGE: "package",
    PER_NIGHT: "night",
    PER_GUEST: "guest",
  }[unit];
}

function sourceLabel(entry: PricingBreakdown[number]): string {
  const rate = entry.ruleKind === "BASE" ? "Standard rate" : entry.rateName;
  if (entry.chargeType === "ADDITIONAL_GUEST")
    return `${rate} · Additional guest`;
  if (entry.chargeType === "ENTRANCE") return `${rate} · Entrance`;
  return rate;
}

export function PricingBreakdownList({
  breakdown,
  title = "Price breakdown",
}: {
  breakdown: PricingBreakdown | null | undefined;
  title?: string;
}) {
  return (
    <section className="mt-4 border-t border-border-soft pt-4">
      <h3 className="text-sm font-semibold">{title}</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Rates used to calculate this booking.
      </p>
      {breakdown === null || breakdown === undefined ? (
        <p className="mt-2 text-sm text-muted-foreground">
          A dated breakdown is not available for this older saved booking.
        </p>
      ) : breakdown.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          No package charges for this booking.
        </p>
      ) : (
        <div className="mt-4 border-t border-border-soft pt-2">
          <Table
            label={title}
            columns={[
              { width: 140 },
              { width: 220 },
              { width: 110 },
              { width: 120 },
              { width: 120 },
            ]}
          >
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Rate</TableHead>
                <TableHead align="right" numeric>
                  Quantity
                </TableHead>
                <TableHead align="right" numeric>
                  Unit price
                </TableHead>
                <TableHead align="right" numeric>
                  Subtotal
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {breakdown.map((entry) => (
                <TableRow
                  key={`${entry.date}-${entry.sourcePackageId}-${entry.ruleId ?? "base"}-${entry.unit}`}
                >
                  <TableCell>{dateLabel(entry.date)}</TableCell>
                  <TableCell>
                    <p className="font-medium">{sourceLabel(entry)}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {entry.sourcePackageName}
                    </p>
                  </TableCell>
                  <TableCell align="right" numeric>
                    {entry.quantity} {unitLabel(entry.unit)}
                    {entry.quantity === 1 ? "" : "s"}
                  </TableCell>
                  <TableCell align="right" numeric>
                    {money(entry.unitPrice)}
                  </TableCell>
                  <TableCell align="right" numeric className="font-semibold">
                    {money(entry.subtotal)}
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
