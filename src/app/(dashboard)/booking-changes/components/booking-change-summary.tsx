import { VoucherPricingEvidence } from "@/components/booking/voucher-pricing-evidence";
import type { ReactNode } from "react";
import { CalendarDays, Users, Package, ReceiptText } from "lucide-react";
import type { StaffBookingChange } from "@/lib/booking-changes/types";
import { PricingBreakdownList } from "@/components/booking/pricing-breakdown";

function money(value: string) {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}
function date(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}
function timestamp(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}
function Metric({
  label,
  amount,
  emphasis = false,
}: {
  label: string;
  amount: string;
  emphasis?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-lg bg-surface p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={`mt-1 break-all text-xl font-semibold tracking-tight tabular-nums ${emphasis ? "text-primary" : "text-foreground"}`}
      >
        {money(amount)}
      </dd>
    </div>
  );
}
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-medium tabular-nums text-foreground">
        {children}
      </dd>
    </div>
  );
}

export function BookingChangeSummary({
  request,
}: {
  request: StaffBookingChange;
}) {
  const { proposal, feeQuote, settlement } = request;
  return (
    <div className="space-y-5">
      <dl className="flex flex-wrap gap-x-6 gap-y-3 border-b border-border-soft pb-4 text-xs">
        {[
          ["Requested by", request.source === "GUEST" ? "Guest" : "Staff"],
          ["Booking version", String(request.bookingVersion)],
          ["Submitted · Manila", timestamp(request.createdAt)],
          ...(request.decidedAt
            ? [["Decided · Manila", timestamp(request.decidedAt)]]
            : []),
          ...(request.cutoffAt
            ? [["Cutoff · Manila", timestamp(request.cutoffAt)]]
            : []),
          ...(request.paymentDueAt
            ? [["Payment due · Manila", timestamp(request.paymentDueAt)]]
            : []),
          ...(request.approvedAt
            ? [["Approved · Manila", timestamp(request.approvedAt)]]
            : []),
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-medium text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-5">
          {proposal ? (
            <section
              className="overflow-hidden rounded-xl border border-border"
              aria-label="Proposed booking"
            >
              <div className="border-b border-border-soft px-4 py-4">
                <h3 className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <Package size={15} aria-hidden="true" />
                  Proposed booking
                </h3>
                <p className="mt-2 text-lg font-semibold tracking-tight text-foreground">
                  {proposal.package.name}
                </p>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs text-foreground-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays size={14} aria-hidden="true" />
                    {date(proposal.stay.startDate)}
                    {proposal.package.type === "OVERNIGHT"
                      ? ` – ${date(proposal.stay.endDate)}`
                      : " · Day tour"}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users size={14} aria-hidden="true" />
                    {proposal.stay.guestCount}{" "}
                    {proposal.stay.guestCount === 1 ? "guest" : "guests"}
                  </span>
                </div>
              </div>
              <div className="space-y-4 p-4">
                <dl>
                  <Row label="Booking charges">
                    {money(proposal.pricing.totalAmount)}
                  </Row>
                </dl>
                <VoucherPricingEvidence pricing={proposal.pricing} />
                <PricingBreakdownList
                  breakdown={proposal.pricing.breakdown}
                  title="Saved server pricing breakdown"
                />
                {proposal.extras.length ? (
                  <div className="border-t border-border-soft pt-3">
                    <h4 className="text-xs font-medium text-muted-foreground">
                      Extras
                    </h4>
                    <ul className="mt-2 space-y-2">
                      {proposal.extras.map((extra) => (
                        <li
                          key={extra.id}
                          className="flex items-baseline justify-between gap-3 text-sm"
                        >
                          <span className="min-w-0 break-words">
                            {extra.name}
                            {extra.quantity > 1 ? (
                              <span className="text-muted-foreground">
                                {" "}
                                × {extra.quantity}
                              </span>
                            ) : null}
                          </span>
                          <span className="shrink-0 font-medium tabular-nums">
                            {money(extra.subtotal)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <div className="border-t border-border-soft pt-3">
                  <h4 className="text-xs font-medium text-muted-foreground">
                    Proposed contact
                  </h4>
                  <p className="mt-1 text-sm font-medium">
                    {proposal.contact.firstName} {proposal.contact.lastName}
                  </p>
                  <p className="mt-1 break-all text-xs text-foreground-muted">
                    {[proposal.contact.email, proposal.contact.phone]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                {proposal.specialRequests ? (
                  <div className="border-t border-border-soft pt-3">
                    <h4 className="text-xs font-medium text-muted-foreground">
                      Special requests
                    </h4>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm">
                      {proposal.specialRequests}
                    </p>
                  </div>
                ) : null}
              </div>
            </section>
          ) : null}
          {request.guestReason ||
          request.guestMessage ||
          request.internalReason ? (
            <section
              className="space-y-4 rounded-xl border border-border p-4"
              aria-label="Request notes"
            >
              {request.guestReason ? (
                <div>
                  <h3 className="text-xs font-semibold text-muted-foreground">
                    Guest reason
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {request.guestReason}
                  </p>
                </div>
              ) : null}
              {request.guestMessage ? (
                <div>
                  <h3 className="text-xs font-semibold text-muted-foreground">
                    Guest-facing message
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {request.guestMessage}
                  </p>
                </div>
              ) : null}
              {request.internalReason ? (
                <div>
                  <h3 className="text-xs font-semibold text-muted-foreground">
                    Internal reason · staff only
                  </h3>
                  <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">
                    {request.internalReason}
                  </p>
                </div>
              ) : null}
            </section>
          ) : null}
        </div>
        <section
          className="min-w-0 rounded-xl border border-border bg-background p-4"
          aria-label="Financial impact"
        >
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <ReceiptText
              size={16}
              className="text-muted-foreground"
              aria-hidden="true"
            />
            Financial impact
          </h3>
          {feeQuote ? (
            <>
              <p className="mt-1 text-xs text-muted-foreground">
                Saved backend quote
              </p>
              {request.paymentOption || feeQuote.paymentOption ? (
                <p className="mt-3 rounded-lg bg-primary-soft px-3 py-2 text-sm">
                  Payment option:{" "}
                  <b>{request.paymentOption ?? feeQuote.paymentOption}</b>
                  {request.paymentRequiredAmount !== null ? (
                    <>
                      {" · "}required now:{" "}
                      {money(request.paymentRequiredAmount)}
                    </>
                  ) : null}
                </p>
              ) : null}
              <dl className="mt-4 grid grid-cols-2 gap-2">
                {request.kind !== "CANCELLATION" ? (
                  <>
                    <Metric
                      label="Total including fee"
                      amount={feeQuote.revisedPayable}
                    />
                    <Metric
                      label="Balance due"
                      amount={feeQuote.balanceDue}
                      emphasis={feeQuote.balanceDue !== "0.00"}
                    />
                  </>
                ) : null}
                <Metric
                  label="Net refund"
                  amount={feeQuote.netRefund}
                  emphasis={feeQuote.netRefund !== "0.00"}
                />
                <Metric label="Applied fee" amount={feeQuote.appliedFee} />
              </dl>
              <dl className="mt-4 space-y-3 border-t border-border pt-4">
                <Row label="Available payments">
                  {money(feeQuote.availablePayments)}
                </Row>
                <Row label="Charges before fee">
                  {money(feeQuote.revisedCharges)}
                </Row>
                <Row label="Refundable before fee">
                  {money(feeQuote.refundableBeforeFee)}
                </Row>
                <Row label="Configured fee">
                  {money(feeQuote.configuredFee)}
                </Row>
                {feeQuote.requiredPayment !== undefined ? (
                  <Row label="Required payment">
                    {money(feeQuote.requiredPayment)}
                  </Row>
                ) : null}
                {feeQuote.paymentShortfall !== undefined ? (
                  <Row label="Payment shortfall">
                    {money(feeQuote.paymentShortfall)}
                  </Row>
                ) : null}
                {feeQuote.fullPaymentAmount !== undefined ? (
                  <Row label="Full payment amount">
                    {money(feeQuote.fullPaymentAmount)}
                  </Row>
                ) : null}
                {request.cutoffDays !== null ? (
                  <Row label="Cutoff window">
                    {request.cutoffDays}{" "}
                    {request.cutoffDays === 1 ? "day" : "days"}
                  </Row>
                ) : null}
              </dl>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              No saved fee quote available.
            </p>
          )}
        </section>
      </div>
      {settlement ? (
        <section
          className="rounded-xl border border-border bg-background p-4"
          aria-label="Saved settlement"
        >
          <h3 className="text-sm font-semibold">Saved settlement</h3>
          <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Metric label="Agreed refund" amount={settlement.agreedAmount} />
            <Metric label="Refund paid" amount={settlement.refundedAmount} />
            <Metric
              label="Remaining refund"
              amount={settlement.remainingAmount}
              emphasis={settlement.remainingAmount !== "0.00"}
            />
            <Metric label="Retained fee" amount={settlement.retainedFee} />
          </dl>
          {settlement.refundTiming || settlement.refundDueAt ? (
            <dl className="mt-4 space-y-3 border-t border-border pt-4">
              {settlement.refundTiming ? (
                <Row label="Refund timing">
                  {settlement.refundTiming === "CHECK_IN_DAY"
                    ? "Check-in day"
                    : "Now"}
                </Row>
              ) : null}
              {settlement.refundDueAt ? (
                <Row label="Refund due · Manila">
                  {timestamp(settlement.refundDueAt)}
                </Row>
              ) : null}
            </dl>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
