import { listBookingChangeRequests } from "@/lib/booking-changes/booking-changes-api";
import type { BookingChangeSettlement } from "@/lib/booking-changes/types";
import { getReservation } from "@/lib/reservations/reservations-api";

export type RefundReviewStatus =
  "Pending" | "Partially Refunded" | "Fully Refunded" | "Needs Review";
export type RefundReviewRow = BookingChangeSettlement & {
  reservationId: string;
  guestName: string | null;
  bookingReference: string | null;
  reason: string | null;
  checkedOut: boolean;
  detailsUnavailable: boolean;
};
const cents = (value: string) => BigInt(value.replace(".", ""));
export function refundReviewStatus(
  row: BookingChangeSettlement,
): RefundReviewStatus {
  const agreed = cents(row.agreedAmount),
    refunded = cents(row.refundedAmount),
    remaining = cents(row.remainingAmount);
  if (
    agreed < 0 ||
    refunded < 0 ||
    remaining < 0 ||
    agreed !== refunded + remaining
  )
    return "Needs Review";
  if (remaining === BigInt(0)) return "Fully Refunded";
  return refunded === BigInt(0) ? "Pending" : "Partially Refunded";
}

/** Read existing approved settlements; amounts are returned unchanged by the API. */
export async function loadRefundReview(
  canReadReservations: boolean,
  isCurrent: () => boolean = () => true,
): Promise<RefundReviewRow[]> {
  const rows = new Map<string, RefundReviewRow>();
  let page = 1;
  while (isCurrent()) {
    const response = await listBookingChangeRequests({
      status: "APPROVED",
      page,
      limit: 100,
    });
    if (!isCurrent()) return [];
    for (const change of response.data) {
      const settlement = change.settlement;
      if (
        !settlement ||
        (cents(settlement.agreedAmount) === BigInt(0) &&
          cents(settlement.remainingAmount) === BigInt(0))
      )
        continue;
      rows.set(settlement.id, {
        ...settlement,
        reservationId: change.reservationId,
        guestName: null,
        bookingReference: null,
        reason: change.internalReason || change.guestReason || null,
        checkedOut: false,
        detailsUnavailable: false,
      });
    }
    if (page * response.limit >= response.total) break;
    if (!response.data.length || response.limit < 1)
      throw new Error(
        "Refund details could not be fully loaded. Please refresh.",
      );
    page++;
  }
  if (!isCurrent()) return [];
  if (!canReadReservations) return [...rows.values()];
  const ids = [...new Set([...rows.values()].map((row) => row.reservationId))];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(4, ids.length) }, async () => {
      while (next < ids.length && isCurrent()) {
        const id = ids[next++];
        try {
          const reservation = await getReservation(id);
          if (!isCurrent()) return;
          for (const row of rows.values())
            if (row.reservationId === id) {
              row.guestName =
                `${reservation.contact.firstName} ${reservation.contact.lastName}`.trim();
              row.bookingReference = reservation.bookingReference;
              row.checkedOut = reservation.status === "CHECKED_OUT";
            }
        } catch {
          if (!isCurrent()) return;
          for (const row of rows.values())
            if (row.reservationId === id) row.detailsUnavailable = true;
        }
      }
    }),
  );
  return [...rows.values()];
}

export async function countOutstandingRefunds(
  isCurrent: () => boolean = () => true,
): Promise<number> {
  const rows = await loadRefundReview(false, isCurrent);
  return rows.filter((row) => refundReviewStatus(row) !== "Fully Refunded")
    .length;
}
