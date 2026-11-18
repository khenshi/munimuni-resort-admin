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
  StayCheckInRoom,
  StayCheckoutRoom,
  StayRoomMaterialIssueInput,
  StayRoomMaterialInspectionInput,
  StayReadiness,
  StayReadinessBlocker,
  StayReadinessWarning,
} from "@/lib/reservations/types";

import { RecordReservationPaymentDialog } from "./record-reservation-payment-dialog";

type InspectionDraftLine = {
  materialId: string;
  usableQuantity: string;
  damagedQuantity: string;
  missingQuantity: string;
  note: string;
};

type InspectionDraft = Record<string, Record<string, InspectionDraftLine>>;

type IssueDraftLine = {
  materialId: string;
  quantity: string;
};

type IssueDraft = Record<string, Record<string, IssueDraftLine>>;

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
  RENTAL_ITEMS_OUTSTANDING: "Rental equipment has not been returned.",
  RENTAL_PAYMENT_DUE: "The linked equipment rentals have an unpaid balance.",
  ROOM_MATERIAL_INSPECTION_REQUIRED:
    "Inspect and segregate the room linen before checkout.",
};

const warningLabels: Record<StayReadinessWarning, string> = {
  HOUSEKEEPING_PENDING:
    "Housekeeping is still pending for an assigned room. The guest may check in while the task continues.",
};

function checkoutInspectionDraft(rooms: StayCheckoutRoom[]): InspectionDraft {
  return Object.fromEntries(
    rooms.map((room) => [
      room.accommodationUnit.id,
      Object.fromEntries(
        room.materials.map((entry) => [
          entry.material.id,
          {
            materialId: entry.material.id,
            usableQuantity: entry.currentQuantity,
            damagedQuantity: "0",
            missingQuantity: "0",
            note: "",
          },
        ]),
      ),
    ]),
  );
}

function checkInMaterialsDraft(rooms: StayCheckInRoom[]): IssueDraft {
  return Object.fromEntries(
    rooms.map((room) => [
      room.accommodationUnit.id,
      Object.fromEntries(
        room.materials.map((entry) => [
          entry.material.id,
          {
            materialId: entry.material.id,
            quantity: Math.max(
              0,
              Number(entry.requiredQuantity) - Number(entry.currentQuantity),
            ).toString(),
          },
        ]),
      ),
    ]),
  );
}

function decimalInput(value: string): boolean {
  return /^\d{1,11}(?:\.\d{1,3})?$/.test(value.trim());
}

function checkoutInspectionInput(
  rooms: StayCheckoutRoom[],
  draft: InspectionDraft,
): { input: StayRoomMaterialInspectionInput[] | null; error: string | null } {
  const input: StayRoomMaterialInspectionInput[] = [];
  for (const room of rooms) {
    const roomDraft = draft[room.accommodationUnit.id] ?? {};
    const lines = [];
    for (const entry of room.materials) {
      const line = roomDraft[entry.material.id];
      if (!line)
        return {
          input: null,
          error: `Complete the inspection for ${room.accommodationUnit.name}.`,
        };
      if (
        !decimalInput(line.usableQuantity) ||
        !decimalInput(line.damagedQuantity) ||
        !decimalInput(line.missingQuantity)
      )
        return {
          input: null,
          error: `Use non-negative quantities with up to three decimals for ${entry.material.name}.`,
        };
      const total =
        Number(line.usableQuantity) +
        Number(line.damagedQuantity) +
        Number(line.missingQuantity);
      if (Math.abs(total - Number(entry.currentQuantity)) > 0.0005)
        return {
          input: null,
          error: `${entry.material.name} in ${room.accommodationUnit.name} must equal the current room stock of ${entry.currentQuantity}.`,
        };
      lines.push({
        materialId: line.materialId,
        usableQuantity: line.usableQuantity.trim(),
        damagedQuantity: line.damagedQuantity.trim(),
        missingQuantity: line.missingQuantity.trim(),
        note: line.note.trim() || null,
      });
    }
    input.push({
      accommodationUnitId: room.accommodationUnit.id,
      lines,
    });
  }
  return { input, error: null };
}

function checkInMaterialsInput(
  rooms: StayCheckInRoom[],
  draft: IssueDraft,
): { input: StayRoomMaterialIssueInput[] | null; error: string | null } {
  const input: StayRoomMaterialIssueInput[] = [];
  const requestedByMaterial = new Map<string, number>();
  const availabilityByMaterial = new Map<
    string,
    { name: string; quantity: number }
  >();
  for (const room of rooms) {
    const roomDraft = draft[room.accommodationUnit.id] ?? {};
    const lines = [];
    for (const entry of room.materials) {
      const line = roomDraft[entry.material.id];
      if (!line)
        return {
          input: null,
          error: `Complete the check-in materials for ${room.accommodationUnit.name}.`,
        };
      if (!decimalInput(line.quantity))
        return {
          input: null,
          error: `Use a non-negative quantity with up to three decimals for ${entry.material.name}.`,
        };
      const quantity = Number(line.quantity);
      const shortage = Math.max(
        0,
        Number(entry.requiredQuantity) - Number(entry.currentQuantity),
      );
      const available = Number(entry.availableQuantity);
      if (quantity > shortage + 0.0005)
        return {
          input: null,
          error: `${entry.material.name} in ${room.accommodationUnit.name} cannot exceed the room shortage of ${entry.requiredQuantity} minus current stock.`,
        };
      if (quantity > available + 0.0005)
        return {
          input: null,
          error: `${entry.material.name} cannot exceed the available stock of ${entry.availableQuantity}.`,
        };
      requestedByMaterial.set(
        entry.material.id,
        (requestedByMaterial.get(entry.material.id) ?? 0) + quantity,
      );
      availabilityByMaterial.set(entry.material.id, {
        name: entry.material.name,
        quantity: available,
      });
      lines.push({
        materialId: line.materialId,
        quantity: line.quantity.trim(),
      });
    }
    input.push({ accommodationUnitId: room.accommodationUnit.id, lines });
  }
  for (const [materialId, quantity] of requestedByMaterial) {
    const availability = availabilityByMaterial.get(materialId)!;
    if (quantity > availability.quantity + 0.0005)
      return {
        input: null,
        error: `The total check-in quantity for ${availability.name} cannot exceed available stock of ${availability.quantity}.`,
      };
  }
  return { input, error: null };
}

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
  showPaymentAction = true,
}: {
  showPaymentAction?: boolean;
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
  const [inspection, setInspection] = useState<InspectionDraft>({});
  const [issueMaterials, setIssueMaterials] = useState<IssueDraft>({});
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
  const checkoutRooms =
    action === "check-out" ? (readiness?.checkOut.rooms ?? []) : [];
  const checkInRooms =
    action === "check-in" ? (readiness?.checkIn.rooms ?? []) : [];
  const checkInWarnings =
    action === "check-in" ? (readiness?.checkIn.warnings ?? []) : [];
  const inspectionOnlyBlocker =
    action === "check-out" &&
    assessment?.blockers.length === 1 &&
    assessment.blockers[0] === "ROOM_MATERIAL_INSPECTION_REQUIRED";
  const canProceed =
    allowed &&
    Boolean(assessment) &&
    (assessment?.eligible || inspectionOnlyBlocker);

  function beginConfirmation() {
    setError(null);
    if (action === "check-in")
      setIssueMaterials(checkInMaterialsDraft(checkInRooms));
    else setInspection(checkoutInspectionDraft(checkoutRooms));
    setConfirming(action);
  }

  async function performAction() {
    const checkInInput =
      action === "check-in"
        ? checkInMaterialsInput(checkInRooms, issueMaterials)
        : { input: null, error: null };
    const checkoutInput =
      action === "check-out"
        ? checkoutInspectionInput(checkoutRooms, inspection)
        : { input: undefined, error: null };
    if (checkInInput.error) {
      setError(checkInInput.error);
      return;
    }
    if (checkoutInput.error) {
      setError(checkoutInput.error);
      return;
    }
    setSubmitting(action);
    onBusyChange?.(true);
    setError(null);
    try {
      const updated =
        action === "check-in"
          ? await checkInReservation(reservation.id, {
              roomMaterials: checkInInput.input ?? [],
            })
          : await checkOutReservation(reservation.id, {
              inspection: checkoutInput.input ?? undefined,
            });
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
          {checkInWarnings.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 rounded-lg bg-warning-soft px-4 py-3 pl-9 text-sm text-warning-foreground">
              {checkInWarnings.map((warning) => (
                <li key={warning}>{warningLabels[warning]}</li>
              ))}
            </ul>
          )}
          {canProceed && confirming !== action && (
            <div className="mt-4 flex justify-end">
              <Button size="sm" onClick={beginConfirmation}>
                {action === "check-in"
                  ? "Check in guest"
                  : inspectionOnlyBlocker
                    ? "Inspect materials"
                    : "Check out guest"}
              </Button>
            </div>
          )}
          {canProceed && confirming === action && (
            <div className="mt-4 rounded-lg border border-border bg-surface p-3">
              <p className="font-semibold">Confirm {action}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {action === "check-out"
                  ? "Separate the current room stock into usable, damaged, and missing quantities. Checkout remains blocked until every line is accounted for."
                  : "Edit the quantities issued to each room. Set a quantity to zero when the stockroom cannot provide it; the room standard remains unchanged."}
              </p>
              {action === "check-in" &&
                checkInRooms.some((room) => room.materials.length > 0) && (
                  <div className="mt-4 space-y-4">
                    {checkInRooms.map((room) => (
                      <div
                        key={room.accommodationUnit.id}
                        className="rounded-lg border border-border-soft bg-background p-3"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-semibold">
                            {room.accommodationUnit.name} (
                            {room.accommodationUnit.code})
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Editable issue quantities
                          </p>
                        </div>
                        <div className="mt-3 space-y-3">
                          {room.materials.map((entry) => {
                            const line =
                              issueMaterials[room.accommodationUnit.id]?.[
                                entry.material.id
                              ];
                            if (!line) return null;
                            return (
                              <div
                                key={entry.material.id}
                                className="border-t border-border-soft pt-3 first:border-t-0 first:pt-0"
                              >
                                <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                                  <span className="font-medium">
                                    {entry.material.name}
                                  </span>
                                  <span className="text-muted-foreground">
                                    Required {entry.requiredQuantity} · Current{" "}
                                    {entry.currentQuantity} · Available{" "}
                                    {entry.availableQuantity}{" "}
                                    {entry.material.unit.symbol ??
                                      entry.material.unit.code}
                                  </span>
                                </div>
                                <label className="mt-2 block text-xs text-muted-foreground">
                                  <span className="mb-1 block">
                                    Quantity to issue
                                  </span>
                                  <input
                                    className="w-full rounded-[9px] border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                                    inputMode="decimal"
                                    value={line.quantity}
                                    onChange={(event) =>
                                      setIssueMaterials((current) => ({
                                        ...current,
                                        [room.accommodationUnit.id]: {
                                          ...current[room.accommodationUnit.id],
                                          [entry.material.id]: {
                                            ...line,
                                            quantity: event.target.value,
                                          },
                                        },
                                      }))
                                    }
                                  />
                                </label>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              {action === "check-out" &&
                checkoutRooms.some((room) => room.materials.length > 0) && (
                  <div className="mt-4 space-y-4">
                    {checkoutRooms.map((room) => (
                      <div
                        key={room.accommodationUnit.id}
                        className="rounded-lg border border-border-soft bg-background p-3"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="font-semibold">
                            {room.accommodationUnit.name} (
                            {room.accommodationUnit.code})
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Current room stock
                          </p>
                        </div>
                        <div className="mt-3 space-y-3">
                          {room.materials.map((entry) => {
                            const line =
                              inspection[room.accommodationUnit.id]?.[
                                entry.material.id
                              ];
                            if (!line) return null;
                            const updateLine = (
                              field: keyof InspectionDraftLine,
                              value: string,
                            ) =>
                              setInspection((current) => ({
                                ...current,
                                [room.accommodationUnit.id]: {
                                  ...current[room.accommodationUnit.id],
                                  [entry.material.id]: {
                                    ...line,
                                    [field]: value,
                                  },
                                },
                              }));
                            return (
                              <div
                                key={entry.material.id}
                                className="border-t border-border-soft pt-3 first:border-t-0 first:pt-0"
                              >
                                <div className="flex flex-wrap justify-between gap-2 text-sm">
                                  <span className="font-medium">
                                    {entry.material.name}
                                  </span>
                                  <span className="text-muted-foreground">
                                    Required {entry.requiredQuantity} · Current{" "}
                                    {entry.currentQuantity}{" "}
                                    {entry.material.unit.symbol ??
                                      entry.material.unit.code}
                                  </span>
                                </div>
                                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                                  {(
                                    [
                                      "usableQuantity",
                                      "damagedQuantity",
                                      "missingQuantity",
                                    ] as const
                                  ).map((field) => (
                                    <label
                                      key={field}
                                      className="text-xs text-muted-foreground"
                                    >
                                      <span className="mb-1 block">
                                        {field === "usableQuantity"
                                          ? "Usable"
                                          : field === "damagedQuantity"
                                            ? "Damaged"
                                            : "Missing"}
                                      </span>
                                      <input
                                        className="w-full rounded-[9px] border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                                        inputMode="decimal"
                                        value={line[field]}
                                        onChange={(event) =>
                                          updateLine(field, event.target.value)
                                        }
                                      />
                                    </label>
                                  ))}
                                </div>
                                <label className="mt-2 block text-xs text-muted-foreground">
                                  <span className="mb-1 block">
                                    Note (optional)
                                  </span>
                                  <input
                                    className="w-full rounded-[9px] border border-border bg-surface px-3 py-2 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                                    value={line.note}
                                    maxLength={500}
                                    onChange={(event) =>
                                      updateLine("note", event.target.value)
                                    }
                                  />
                                </label>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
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
