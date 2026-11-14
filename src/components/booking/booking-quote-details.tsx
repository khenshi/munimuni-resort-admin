import { VoucherPricingEvidence } from "@/components/booking/voucher-pricing-evidence";
import type { PublicReservationQuote } from "@/lib/catalog/types";
import { PricingBreakdownList } from "./pricing-breakdown";

function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals.padEnd(2, "0")}`;
}

function dateLabel(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "Asia/Manila",
  }).format(new Date(`${value}T00:00:00+08:00`));
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium">{value}</dd>
    </div>
  );
}

export function BookingQuoteDetails({
  quote,
}: {
  quote: PublicReservationQuote;
}) {
  return (
    <section
      aria-label="Authoritative quote details"
      className="mt-4 border-t border-border-soft pt-4"
    >
      <dl className="grid gap-3 text-sm sm:grid-cols-2">
        <Detail
          label="Package subtotal"
          value={money(quote.pricing.packageSubtotal)}
        />
        <Detail
          label="Entrance subtotal"
          value={money(quote.pricing.entranceSubtotal)}
        />
        {quote.pricing.additionalGuestSubtotal !== undefined && (
          <Detail
            label="Additional guest subtotal"
            value={money(quote.pricing.additionalGuestSubtotal)}
          />
        )}
        <Detail
          label="Extras subtotal"
          value={money(quote.pricing.extrasSubtotal)}
        />
        <Detail
          label="Check-in"
          value={`${dateLabel(quote.stay.startDate)} at ${quote.schedule.checkInTime}`}
        />
        <Detail
          label="Check-out"
          value={`${dateLabel(quote.stay.endDate)} at ${quote.schedule.checkOutTime}`}
        />
      </dl>
      <VoucherPricingEvidence pricing={quote.pricing} />
      <PricingBreakdownList breakdown={quote.pricing.breakdown} />
      <div className="mt-4 border-t border-border-soft pt-4">
        <p className="text-xs font-semibold text-muted-foreground">
          Selected extras
        </p>
        {quote.extras.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">
            No optional extras selected.
          </p>
        ) : (
          <ul className="mt-2 space-y-2 text-sm">
            {quote.extras.map((extra) => (
              <li
                key={extra.id}
                className="flex flex-wrap justify-between gap-2"
              >
                <span>
                  {extra.name} · {extra.quantity} × {money(extra.unitPrice)}
                </span>
                <span className="font-medium tabular-nums">
                  {money(extra.subtotal)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
