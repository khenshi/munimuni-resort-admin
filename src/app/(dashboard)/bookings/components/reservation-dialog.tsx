"use client";

import { useState, type ReactNode } from "react";
import {
  Dialog,
  StatusBadge,
  statusTone,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  TruncatedText,
} from "@/components/ui";
import type {
  StaffReservation,
  ReservationChangeStatus,
} from "@/lib/reservations/types";
import { VoucherPricingEvidence } from "@/components/booking/voucher-pricing-evidence";
import { PricingBreakdownList } from "@/components/booking/pricing-breakdown";
import { ReservationActions } from "./reservation-actions";
import { ReservationOccupants } from "./reservation-occupants";
import { StayOperations } from "./stay-operations";
import { WalkInPaymentEvidence } from "./walk-in-payment-evidence";
import { ReservationPaymentProofs } from "./reservation-payment-proofs";
import { ReservationRevisionHistory } from "./reservation-revision-history";

const statusLabels = {
  CONFIRMED: "Confirmed",
  CHECKED_IN: "Checked in",
  CHECKED_OUT: "Checked out",
  CANCELLED: "Cancelled",
};
const changeStatusLabels: Record<ReservationChangeStatus, string> = {
  NONE: "No active change",
  PENDING_REVIEW: "Pending review",
  AWAITING_CONTACT: "Awaiting guest contact",
};
const extraPricingLabels = {
  FLAT: "Flat",
  PER_GUEST: "Per guest",
  PER_NIGHT: "Per night",
  PER_QUANTITY: "Per quantity",
} as const;
function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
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
function guestName(reservation: StaffReservation): string {
  return (
    [reservation.contact.firstName, reservation.contact.lastName]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(" ") || "—"
  );
}
export function ReservationDialog({
  reservation,
  onClose,
  onUpdated,
}: {
  reservation: StaffReservation;
  onClose: () => void;
  onUpdated: (reservation: StaffReservation) => void;
}) {
  const [readinessRefreshKey, setReadinessRefreshKey] = useState(0);
  const [reviewingPayment, setReviewingPayment] = useState(false);
  const [performingStayAction, setPerformingStayAction] = useState(false);
  function handleUpdated(updated: StaffReservation) {
    setReadinessRefreshKey((current) => current + 1);
    onUpdated(updated);
  }
  return (
    <Dialog
      title={`Reservation ${reservation.bookingReference}`}
      size="2xl"
      onClose={() => {
        if (!reviewingPayment && !performingStayAction) onClose();
      }}
      description={
        <>
          <span className="font-medium text-foreground">
            {reservation.contact.firstName} {reservation.contact.lastName}
          </span>
          <StatusBadge tone={statusTone(reservation.status)}>
            {statusLabels[reservation.status]}
          </StatusBadge>
          {reservation.bookingType === "WALK_IN" && (
            <StatusBadge tone="neutral">Walk-in</StatusBadge>
          )}
          <span>
            {reservation.package.type === "OVERNIGHT"
              ? `${date(reservation.stay.startDate)} – ${date(reservation.stay.endDate)}`
              : date(reservation.stay.startDate)}
          </span>
          <span aria-hidden="true" className="text-border">
            |
          </span>
          <span>
            <span className="text-foreground-muted">Balance</span>{" "}
            <span className="font-semibold tabular-nums text-foreground">
              {money(reservation.paymentSummary.balanceDue)}
            </span>
          </span>
        </>
      }
    >
      {reservation.status === "CANCELLED" && (
        <div className="mb-5 rounded-lg border border-status-neutral-border bg-status-neutral-soft px-4 py-3 text-sm">
          <p className="font-semibold text-status-neutral">
            Reservation cancelled
          </p>
          <p className="mt-1 text-foreground-muted">
            This booking was closed and no longer consumes availability.
          </p>
        </div>
      )}
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(400px,0.9fr)]">
        <div className="order-2 min-w-0 lg:order-1">
          <Details
            title="Booking"
            rows={[
              ["Status", statusLabels[reservation.status]],
              ["Booking version", String(reservation.bookingVersion)],
              ["Change status", changeStatusLabels[reservation.changeStatus]],
              ["Package", reservation.package.name],
              ["Arrival", date(reservation.stay.startDate)],
              [
                reservation.package.type === "OVERNIGHT"
                  ? "Checkout"
                  : "Booking type",
                reservation.package.type === "OVERNIGHT"
                  ? date(reservation.stay.endDate)
                  : "Day tour",
              ],
              ["Guests", String(reservation.stay.guestCount)],
              [
                "Guest list",
                `${reservation.occupantRegistration.registeredCount} of ${reservation.occupantRegistration.expectedCount} registered`,
              ],
            ]}
          />
          <Details
            title="Contact"
            rows={[
              ["Name", guestName(reservation)],
              ["Phone", reservation.contact.phone],
              ["Email", reservation.contact.email ?? "—"],
              ["Special requests", reservation.specialRequests ?? "None"],
            ]}
          />
          <ReservationRevisionHistory reservationId={reservation.id} />
          <section className="mt-6 border-t border-border-soft pt-5">
            <h3 className="text-sm font-semibold">Saved booking extras</h3>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              These historical values were saved with the reservation and do not
              change when the live Extras catalog is edited.
            </p>
            {reservation.extras.length === 0 ? (
              <p className="mt-3 text-sm text-foreground-muted">
                No extras were selected.
              </p>
            ) : (
              <div className="mt-3 min-w-0">
                <Table
                  label="Reservations details"
                  columns={[
                    { width: 220 },
                    { width: 150 },
                    { width: 110 },
                    { width: 90 },
                    { width: 110 },
                  ]}
                >
                  <TableHeader>
                    <TableRow>
                      <TableHead className="pr-3">Extra</TableHead>
                      <TableHead>Pricing</TableHead>
                      <TableHead numeric>Unit price</TableHead>
                      <TableHead numeric>Quantity</TableHead>
                      <TableHead numeric className="pl-3">
                        Subtotal
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {reservation.extras.map((extra) => (
                      <TableRow key={extra.id}>
                        <TableCell className="pr-3">
                          <p className="font-medium">
                            <TruncatedText>{extra.name}</TruncatedText>
                          </p>

                          {extra.effect === "EARLY_CHECK_IN" && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              <TruncatedText>
                                Early check-in at {extra.earlyCheckInTime}
                              </TruncatedText>
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          {extraPricingLabels[extra.pricingMode]}
                        </TableCell>
                        <TableCell numeric className="tabular-nums">
                          {money(extra.unitPrice)}
                        </TableCell>
                        <TableCell numeric className="tabular-nums">
                          {extra.quantity}
                        </TableCell>
                        <TableCell
                          numeric
                          className="pl-3 font-medium tabular-nums"
                        >
                          {money(extra.subtotal)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </section>
          <Details
            title="Saved effective schedule"
            rows={[
              [
                "Check-in",
                `${dateTime(reservation.schedule.scheduledCheckInAt)} (${reservation.schedule.checkInTime})`,
              ],
              [
                "Check-out",
                `${dateTime(reservation.schedule.scheduledCheckOutAt)} (${reservation.schedule.checkOutTime})`,
              ],
              ["Timezone", reservation.schedule.timezone],
            ]}
          />
          <Details
            title="Deposit and balance"
            rows={[
              ["Reservation total", money(reservation.pricing.totalAmount)],
              ["Package subtotal", money(reservation.pricing.packageSubtotal)],
              [
                "Entrance subtotal",
                money(reservation.pricing.entranceSubtotal),
              ],
              ["Extras subtotal", money(reservation.pricing.extrasSubtotal)],
              ["Balance due", money(reservation.paymentSummary.balanceDue)],
              [
                `Required deposit (${reservation.deposit.percentage}%)`,
                money(reservation.deposit.requiredAmount),
              ],
              [
                "Deposit",
                <StatusBadge
                  key="deposit"
                  tone={reservation.deposit.satisfied ? "success" : "warning"}
                >
                  {reservation.deposit.satisfied ? "Satisfied" : "Outstanding"}
                </StatusBadge>,
              ],
              [
                "Payment",
                <StatusBadge
                  key="payment"
                  tone={statusTone(reservation.paymentSummary.state)}
                >
                  {reservation.paymentSummary.state.replaceAll("_", " ")}
                </StatusBadge>,
              ],
            ]}
          />
          <ReservationPaymentProofs
            key={reservation.id}
            reservationId={reservation.id}
            onUpdated={handleUpdated}
            onBusyChange={setReviewingPayment}
          />
          <VoucherPricingEvidence pricing={reservation.pricing} />
          <PricingBreakdownList
            breakdown={reservation.pricing.breakdown}
            title="Saved server pricing breakdown"
          />
          {reservation.bookingType === "WALK_IN" && (
            <WalkInPaymentEvidence reservationId={reservation.id} />
          )}
          {reservation.package.accommodationRequirements.length > 0 && (
            <section className="mt-6 border-t border-border-soft pt-5">
              <h3 className="text-sm font-semibold">Physical units</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                Required:{" "}
                {reservation.package.accommodationRequirements
                  .map(
                    (requirement) =>
                      `${requirement.quantity}× ${requirement.accommodationTypeName}`,
                  )
                  .join(", ")}
              </p>
              {reservation.unitAssignments.length ? (
                <ul className="mt-3 space-y-2">
                  {reservation.unitAssignments.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-lg bg-background px-3 py-2 text-sm"
                    >
                      <b>{item.unit.code}</b> · {item.unit.name} ·{" "}
                      {item.accommodationType.name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  No physical units are assigned.
                </p>
              )}
            </section>
          )}
        </div>
        <aside className="order-1 min-w-0 [&>section:first-child]:mt-0 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0 lg:order-2 lg:sticky lg:top-0 lg:self-start lg:border-l lg:border-border-soft lg:pl-6">
          <StayOperations
            reservation={reservation}
            onUpdated={handleUpdated}
            refreshKey={readinessRefreshKey}
            onBusyChange={setPerformingStayAction}
          />
          <ReservationOccupants
            reservation={reservation}
            onReservationUpdated={handleUpdated}
          />
          <ReservationActions
            reservation={reservation}
            onUpdated={handleUpdated}
          />
        </aside>
      </div>
    </Dialog>
  );
}

function Details({
  title,
  rows,
}: {
  title: string;
  rows: Array<[string, ReactNode]>;
}) {
  return (
    <section className="mt-6 first:mt-0 first:border-0 border-t border-border-soft pt-5 first:pt-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs font-semibold text-muted-foreground">
              {label}
            </dt>
            <dd className="mt-1 break-words text-foreground">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
