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
  if (entry.ruleKind === "BASE") return "Regular base price";
  return `${entry.rateName} · ${entry.ruleKind === "DATE_RANGE" ? "date range" : "weekday rule"}`;
}

export function PricingBreakdownList({
  breakdown,
  title = "Server pricing breakdown",
}: {
  breakdown: PricingBreakdown | null | undefined;
  title?: string;
}) {
  return (
    <section className="mt-4 border-t border-border-soft pt-4">
      <h4 className="text-xs font-semibold text-muted-foreground">{title}</h4>
      {breakdown === null || breakdown === undefined ? (
        <p className="mt-2 text-sm text-muted-foreground">
          A dated breakdown is not available for this older saved booking.
        </p>
      ) : breakdown.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          No package pricing lines were returned.
        </p>
      ) : (
        <div className="mt-2 overflow-x-auto rounded-lg border border-border-soft">
          <table className="w-full min-w-[620px] text-left text-xs">
            <thead className="bg-surface text-muted-foreground">
              <tr>
                <th className="px-3 py-2 font-semibold">Charged date</th>
                <th className="px-3 py-2 font-semibold">Rate source</th>
                <th className="px-3 py-2 font-semibold">Unit</th>
                <th className="px-3 py-2 text-right font-semibold">Quantity</th>
                <th className="px-3 py-2 text-right font-semibold">Unit price</th>
                <th className="px-3 py-2 text-right font-semibold">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {breakdown.map((entry) => (
                <tr key={`${entry.date}-${entry.sourcePackageId}-${entry.ruleId ?? "base"}-${entry.unit}`} className="border-t border-border-soft">
                  <td className="px-3 py-2 whitespace-nowrap">{dateLabel(entry.date)}</td>
                  <td className="px-3 py-2">
                    <p className="font-medium">{sourceLabel(entry)}</p>
                    <p className="text-muted-foreground">{entry.sourcePackageName}</p>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{unitLabel(entry.unit)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{entry.quantity}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(entry.unitPrice)}</td>
                  <td className="px-3 py-2 text-right font-medium tabular-nums">{money(entry.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
