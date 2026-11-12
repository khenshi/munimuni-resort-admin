"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  checkInReservation,
  checkOutReservation,
  getReservation,
  getStayReadiness,
} from "@/lib/reservations/reservations-api";
import type {
  StaffReservation,
  StayReadiness,
  StayReadinessBlocker,
} from "@/lib/reservations/types";

import { RecordReservationPaymentDialog } from "./record-reservation-payment-dialog";

const blockerLabels: Record<StayReadinessBlocker, string> = {
  BOOKING_REQUEST_PENDING: "Review the pending booking change before check-in.",
  AWAITING_CONTACT: "Resolve the booking revision hold before check-in.",
  BOOKING_PAYMENT_PENDING:
    "Collect and verify payment for the amended booking before check-in.",
  REFUND_PAYOUT_DUE: "Record the agreed refund payout before checkout.",
  WRONG_STATUS: "The reservation is not in the required stay status.",
  OUTSIDE_BOOKED_DATES: "Today is outside the saved booking dates.",
  BEFORE_CHECK_IN_TIME: "The saved check-in time has not arrived.",
  CHECK_IN_WINDOW_ENDED: "The saved check-in window has ended.",
  INCOMPLETE_OCCUPANTS: "The guest list is incomplete.",
  PAYMENT_DUE: "The reservation still has a verified balance due.",
  INVALID_ASSIGNMENTS:
    "Required physical-unit assignments are incomplete or invalid.",
  UNIT_OCCUPIED: "An assigned physical unit is currently occupied.",
  UNIT_NOT_CLEAN:
    "An assigned physical unit still requires housekeeping before check-in.",
  RENTAL_ITEMS_OUTSTANDING: "Rental equipment has not been returned.",
  RENTAL_PAYMENT_DUE: "The linked equipment rentals have an unpaid balance.",
};

function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function actionError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The stay action could not be completed. Please try again.";
  if (error.status === 403)
    return "You do not have permission to perform this stay action.";
  if (error.status === 409)
    return "Readiness changed before the action completed. Review the refreshed blockers before trying again.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "Stay operations are temporarily unavailable.";
  return error.message;
}

export function StayOperations({
  reservation,
  onUpdated,
  refreshKey = 0,
  onBusyChange,
  onManageGuests,
  showPaymentAction = true,
}: {
  showPaymentAction?: boolean;
  onManageGuests?: () => void;
  reservation: StaffReservation;
  onUpdated: (reservation: StaffReservation) => void;
  refreshKey?: number;
  onBusyChange?: (busy: boolean) => void;
}) {
  const { user } = useAuth();
  const [recordingPayment, setRecordingPayment] = useState(false);
  const canRecordPayment = hasPermission(user, permissions.paymentsCreate);
  const canCheckIn = hasPermission(user, permissions.reservationsCheckIn);
  const canCheckOut = hasPermission(user, permissions.reservationsCheckOut);
  const relevant =
    reservation.status === "CONFIRMED" || reservation.status === "CHECKED_IN";
  const [readiness, setReadiness] = useState<StayReadiness | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState<"check-in" | "check-out" | null>(
    null,
  );
  const [confirming, setConfirming] = useState<"check-in" | "check-out" | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  const loadReadiness = useCallback(
    async (clearError = false) => {
      setLoading(true);
      if (clearError) setError(null);
      try {
        setReadiness(await getStayReadiness(reservation.id));
      } catch (caught) {
        setError(actionError(caught));
      } finally {
        setLoading(false);
      }
    },
    [reservation.id],
  );

  useEffect(() => {
    if (relevant && (canCheckIn || canCheckOut)) void loadReadiness();
  }, [
    reservation.id,
    reservation.status,
    reservation.bookingVersion,
    reservation.changeStatus,
    reservation.occupantRegistration.registeredCount,
    reservation.paymentSummary.balanceDue,
    reservation.unitAssignments.length,
    relevant,
    canCheckIn,
    canCheckOut,
    loadReadiness,
    refreshKey,
  ]);

  if (!relevant || (!canCheckIn && !canCheckOut)) return null;

  const action = reservation.status === "CONFIRMED" ? "check-in" : "check-out";
  const allowed = action === "check-in" ? canCheckIn : canCheckOut;
  const assessment =
    readiness?.[action === "check-in" ? "checkIn" : "checkOut"];

  async function performAction() {
    setSubmitting(action);
    onBusyChange?.(true);
    setError(null);
    try {
      const updated =
        action === "check-in"
          ? await checkInReservation(reservation.id)
          : await checkOutReservation(reservation.id);
      setConfirming(null);
      setReadiness(null);
      onUpdated(updated);
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409) {
        try {
          onUpdated(await getReservation(reservation.id));
          setReadiness(await getStayReadiness(reservation.id));
        } catch {
          // Keep the original conflict as the actionable error.
        }
      }
      setConfirming(null);
      setError(actionError(caught));
    } finally {
      setSubmitting(null);
      onBusyChange?.(false);
    }
  }

  return (
    <section className="mt-6 border-t border-border-soft pt-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">Stay readiness</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Review what needs attention before check-in or check-out.
          </p>
        </div>
        <Button
          size="sm"
          variant="secondary"
          disabled={loading}
          onClick={() => void loadReadiness(true)}
        >
          {loading ? "Checking…" : "Refresh readiness"}
        </Button>
      </div>

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {readiness && assessment && (
        <div className="mt-3 rounded-lg bg-background p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">
              {action === "check-in" ? "Check-in" : "Check-out"}:{" "}
              {assessment.eligible ? "Ready" : "Blocked"}
            </p>
            <span className="text-xs text-muted-foreground">
              Checked {dateTime(readiness.evaluatedAt)}
            </span>
          </div>
          <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
            <div>
              <dt className="text-muted-foreground">Guest list</dt>
              <dd>
                {readiness.occupantRegistration.registeredCount} of{" "}
                {readiness.occupantRegistration.expectedCount}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Balance due</dt>
              <dd className="flex flex-wrap items-center gap-2">
                ₱{readiness.paymentSummary.balanceDue}
                {showPaymentAction &&
                  canRecordPayment &&
                  readiness.paymentSummary.balanceDue !== "0.00" && (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={Boolean(submitting)}
                      onClick={() => {
                        setConfirming(null);
                        setRecordingPayment(true);
                      }}
                    >
                      Record payment
                    </Button>
                  )}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Schedule</dt>
              <dd>
                {dateTime(
                  action === "check-in"
                    ? readiness.schedule.scheduledCheckInAt
                    : readiness.schedule.scheduledCheckOutAt,
                )}
              </dd>
            </div>
          </dl>
          {assessment.blockers.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-destructive">
              {assessment.blockers.map((blocker) => (
                <li key={blocker}>{blockerLabels[blocker]}</li>
              ))}
            </ul>
          )}
          {onManageGuests &&
            assessment.blockers.includes("INCOMPLETE_OCCUPANTS") && (
              <Button
                className="mt-3"
                size="sm"
                variant="secondary"
                onClick={onManageGuests}
              >
                Complete guest list
              </Button>
            )}
          {allowed && assessment.eligible && confirming !== action && (
            <div className="mt-4 flex justify-end">
              <Button size="sm" onClick={() => setConfirming(action)}>
                {action === "check-in" ? "Check in guest" : "Check out guest"}
              </Button>
            </div>
          )}
          {allowed && assessment.eligible && confirming === action && (
            <div className="mt-4 rounded-lg border border-border bg-surface p-3">
              <p className="font-semibold">Confirm {action}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                This records the backend’s current Manila timestamp. No custom
                time, payment, or unit assignment is submitted.
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={Boolean(submitting)}
                  onClick={() => setConfirming(null)}
                >
                  Cancel
                </Button>
                <Button
                  size="sm"
                  disabled={Boolean(submitting)}
                  onClick={() => void performAction()}
                >
                  {submitting ? "Working…" : `Confirm ${action}`}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
      {recordingPayment && (
        <RecordReservationPaymentDialog
          reservationId={reservation.id}
          reference={reservation.bookingReference}
          balanceDue={
            readiness?.paymentSummary.balanceDue ??
            reservation.paymentSummary.balanceDue
          }
          onClose={() => setRecordingPayment(false)}
          onBusyChange={onBusyChange}
          onRefresh={async () => {
            try {
              onUpdated(await getReservation(reservation.id));
            } catch {
              setError(
                "Payment details could not be refreshed. Refresh the reservation before collecting another payment.",
              );
            }
            await loadReadiness();
          }}
        />
      )}
    </section>
  );
}
