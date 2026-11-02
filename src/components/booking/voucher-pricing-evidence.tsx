import type { VoucherPricing } from "@/lib/pricing/voucher-evidence";
function money(v: string) {
  const [whole, cents = "00"] = v.split(".");
  return `\u20b1${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${cents.padEnd(2, "0")}`;
}
export function VoucherPricingEvidence({
  pricing,
}: {
  pricing: VoucherPricing | undefined;
}) {
  if (!pricing) return null;
  if (
    pricing.voucher === undefined &&
    pricing.discountAmount === undefined &&
    pricing.discountAllocations === undefined
  )
    return null;
  return (
    <section
      aria-label="Saved voucher evidence"
      className="mt-4 space-y-2 border-t border-border-soft pt-4 text-sm"
    >
      <h4 className="font-semibold">Voucher discount</h4>
      {pricing.voucher && (
        <p>
          {pricing.voucher.code} /{" "}
          {pricing.voucher.applicationBasis === "PER_NIGHT"
            ? "Per charged night"
            : "Eligible subtotal"}{" "}
          /{" "}
          {pricing.voucher.chargeScope === "PACKAGE_ONLY"
            ? "Package and entrance"
            : "Package, entrance and eligible extras"}
        </p>
      )}
      {pricing.discountAmount !== undefined && (
        <p>
          Saved discount: <strong>{money(pricing.discountAmount)}</strong>
        </p>
      )}
      {!!pricing.discountAllocations?.length && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">Server discount allocations</caption>
            <thead>
              <tr>
                {["Charge", "Saved date", "Eligible amount", "Discount"].map(
                  (v) => (
                    <th key={v} className="px-2 py-2">
                      {v}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {pricing.discountAllocations.map((r, i) => (
                <tr key={i} className="border-t border-border-soft">
                  <td className="px-2 py-2">
                    {r.type && r.lineId ? (
                      <>
                        {r.type}
                        <span className="block break-all text-muted-foreground">
                          {r.lineId}
                        </span>
                      </>
                    ) : (
                      "Aggregate discount"
                    )}
                  </td>
                  <td className="px-2 py-2 whitespace-nowrap">
                    {r.date ?? "Not dated"}
                  </td>
                  <td className="px-2 py-2 tabular-nums">
                    {money(r.eligibleAmount)}
                  </td>
                  <td className="px-2 py-2 tabular-nums">
                    {money(r.discountAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted-foreground">
        Saved server evidence. Dates describe the returned charge basis.
      </p>
    </section>
  );
}
