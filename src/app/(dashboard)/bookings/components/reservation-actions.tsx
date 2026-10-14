"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { ActionButton, Button, Field, Input } from "@/components/ui";
import { listAccommodationUnits } from "@/lib/accommodations/accommodations-api";
import { ApiRequestError } from "@/lib/api";
import { getIdempotencyAttempt, type IdempotencyAttempt } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  cancelReservation,
  placeRevisionHold,
  previewBookingChange,
} from "@/lib/booking-changes/booking-changes-api";
import type { BookingChangePreview } from "@/lib/booking-changes/types";
import {
  extendPaymentDeadline,
  getReservation,
  replaceReservationAssignments,
  updateReservationNotes,
  updateReservationStatus,
} from "@/lib/reservations/reservations-api";
import type {
  MutableReservationStatus,
  StaffReservation,
} from "@/lib/reservations/types";
import { ReservationAmendmentDialog } from "./reservation-amendment-dialog";

type Action =
  "status" | "notes" | "assignments" | "deadline" | "cancel" | "hold";
interface UnitOption {
  id: string;
  code: string;
  name: string;
}

const statusLabels: Record<MutableReservationStatus, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

function allowedStatuses(
  reservation: StaffReservation,
): Exclude<MutableReservationStatus, "CANCELLED">[] {
  if (reservation.status === "PENDING")
    return reservation.deposit.satisfied
      ? ["CONFIRMED", "REJECTED"]
      : ["REJECTED"];
  return [];
}

function mutationError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The request could not be completed. Please try again.";
  if (error.status === 403)
    return "You do not have permission to perform this action.";
  if (error.status === 409)
    return `${error.message} The reservation has been reloaded; review its current state before retrying.`;
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The reservation service is temporarily unavailable.";
  return error.message;
}

function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}

export function ReservationActions({
  reservation,
  onUpdated,
}: {
  reservation: StaffReservation;
  onUpdated: (reservation: StaffReservation) => void;
}) {
  const { user } = useAuth();
  const canUpdate = hasPermission(user, permissions.reservationsUpdate);
  const canCancel = hasPermission(user, permissions.reservationsCancel);
  const canAmend = hasPermission(user, permissions.reservationsAmend);
  const canAssign = hasPermission(user, permissions.reservationsAssign);
  const canExtend = hasPermission(user, permissions.paymentsReview);
  const [action, setAction] = useState<Action | null>(null);
  const [status, setStatus] = useState<MutableReservationStatus | "">("");
  const [notes, setNotes] = useState(reservation.internalNotes ?? "");
  const [deadline, setDeadline] = useState("");
  const [reason, setReason] = useState("");
  const [guestMessageValue, setGuestMessageValue] = useState("");
  const [units, setUnits] = useState<Record<string, UnitOption[]>>({});
  const [selectedUnits, setSelectedUnits] = useState<Record<string, string[]>>(
    {},
  );
  const [unitsLoading, setUnitsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [amendmentOpen, setAmendmentOpen] = useState(false);
  const [cancelPreview, setCancelPreview] =
    useState<BookingChangePreview | null>(null);
  const [agreedRefundAmount, setAgreedRefundAmount] = useState("");
  const [attempt, setAttempt] = useState<IdempotencyAttempt | null>(null);
  const transitions = allowedStatuses(reservation);

  useEffect(() => {
    setNotes(reservation.internalNotes ?? "");
    setCancelPreview(null);
    setAgreedRefundAmount("");
    setAttempt(null);
    setSelectedUnits(
      Object.fromEntries(
        reservation.package.accommodationRequirements.map((requirement) => [
          requirement.accommodationTypeId,
          reservation.unitAssignments
            .filter(
              (item) =>
                item.accommodationType.id === requirement.accommodationTypeId,
            )
            .map((item) => item.unit.id),
        ]),
      ),
    );
  }, [reservation]);

  async function openAssignments() {
    setAction("assignments");
    setError(null);
    setUnitsLoading(true);
    try {
      const entries = await Promise.all(
        reservation.package.accommodationRequirements.map(
          async (requirement) => {
            const result = await listAccommodationUnits({
              accommodationTypeId: requirement.accommodationTypeId,
              status: "ACTIVE",
              page: 1,
              limit: 100,
            });
            const options: UnitOption[] = result.data.map((unit) => ({
              id: unit.id,
              code: unit.code,
              name: unit.name,
            }));
            for (const assignment of reservation.unitAssignments.filter(
              (item) =>
                item.accommodationType.id === requirement.accommodationTypeId,
            )) {
              if (!options.some((unit) => unit.id === assignment.unit.id))
                options.push(assignment.unit);
            }
            return [requirement.accommodationTypeId, options] as const;
          },
        ),
      );
      setUnits(Object.fromEntries(entries));
    } catch (caught) {
      setError(mutationError(caught));
    } finally {
      setUnitsLoading(false);
    }
  }

  async function run(task: () => Promise<StaffReservation>, message: string) {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await task();
      onUpdated(updated);
      setAction(null);
      setNotice(message);
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409) {
        try {
          onUpdated(await getReservation(reservation.id));
        } catch {
          /* Preserve the conflict as the actionable error. */
        }
      }
      setError(mutationError(caught));
    } finally {
      setSubmitting(false);
    }
  }

  async function previewCancellation() {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const preview = await previewBookingChange(reservation.id, {
        kind: "CANCELLATION",
      });
      setCancelPreview(preview);
      setAgreedRefundAmount(preview.feeQuote.netRefund);
    } catch (caught) {
      setError(mutationError(caught));
    } finally {
      setSubmitting(false);
    }
  }

  async function applyCancellation() {
    if (!cancelPreview) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    const internalReason = reason.trim();
    const guestMessage = guestMessageValue.trim();
    const nextAttempt = getIdempotencyAttempt(
      attempt,
      JSON.stringify({
        reservationId: reservation.id,
        previewToken: cancelPreview.previewToken,
        internalReason,
        guestMessage,
        agreedRefundAmount,
      }),
    );
    setAttempt(nextAttempt);
    try {
      await cancelReservation(reservation.id, {
        previewToken: cancelPreview.previewToken,
        internalReason,
        guestMessage,
        agreedRefundAmount,
        idempotencyKey: nextAttempt.key,
      });
      onUpdated(await getReservation(reservation.id));
      setAction(null);
      setCancelPreview(null);
      setNotice("Cancellation submitted successfully.");
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409) {
        setCancelPreview(null);
        try {
          onUpdated(await getReservation(reservation.id));
        } catch {
          setError(mutationError(caught));
        }
      }
      setError(mutationError(caught));
    } finally {
      setSubmitting(false);
    }
  }

  async function applyRevisionHold() {
    const internalReason = reason.trim();
    const guestMessage = guestMessageValue.trim();
    const nextAttempt = getIdempotencyAttempt(
      attempt,
      JSON.stringify({
        reservationId: reservation.id,
        internalReason,
        guestMessage,
      }),
    );
    setAttempt(nextAttempt);
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      await placeRevisionHold(reservation.id, {
        internalReason,
        guestMessage,
        idempotencyKey: nextAttempt.key,
      });
      onUpdated(await getReservation(reservation.id));
      setAction(null);
      setNotice("Revision hold placed.");
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409) {
        setAttempt(null);
        try {
          onUpdated(await getReservation(reservation.id));
        } catch {
          setError(mutationError(caught));
        }
      }
      setError(mutationError(caught));
    } finally {
      setSubmitting(false);
    }
  }

  function toggleUnit(typeId: string, unitId: string, limit: number) {
    setSelectedUnits((current) => {
      const selected = current[typeId] ?? [];
      if (selected.includes(unitId))
        return { ...current, [typeId]: selected.filter((id) => id !== unitId) };
      if (selected.length >= limit) return current;
      return { ...current, [typeId]: [...selected, unitId] };
    });
  }

  const requiredUnits = reservation.package.accommodationRequirements.reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
  const assignmentNeeded =
    reservation.status === "PENDING" &&
    reservation.deposit.satisfied &&
    reservation.package.accommodationRequirements.length > 0 &&
    reservation.unitAssignments.length < requiredUnits;
  const deadlineUrgent =
    reservation.status === "PENDING" && !reservation.deposit.satisfied;
  const canAssignUnits =
    canAssign &&
    reservation.package.accommodationRequirements.length > 0 &&
    (reservation.status === "PENDING" || reservation.status === "CONFIRMED");
  const canShowDeadline =
    canExtend &&
    reservation.status === "PENDING" &&
    !reservation.deposit.satisfied &&
    Boolean(reservation.deposit.paymentDeadline);
  const canChangeStatus = canUpdate && transitions.length > 0;
  const canStartCancellation =
    canCancel && ["PENDING", "CONFIRMED"].includes(reservation.status);
  const canStartAmendment =
    canAmend && ["PENDING", "CONFIRMED"].includes(reservation.status);
  const canPlaceRevisionHold =
    canAmend &&
    reservation.changeStatus === "NONE" &&
    ["PENDING", "CONFIRMED"].includes(reservation.status);
  const showActionSection =
    canAssignUnits ||
    canShowDeadline ||
    canChangeStatus ||
    canStartCancellation ||
    canStartAmendment ||
    canPlaceRevisionHold ||
    Boolean(notice || error) ||
    action === "status" ||
    action === "deadline" ||
    action === "assignments";

  return (
    <>
      <section className="mt-6 border-t border-border-soft pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold">Internal notes</h3>
          {canUpdate && action !== "notes" && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setAction("notes");
                setError(null);
              }}
            >
              {reservation.internalNotes ? "Edit notes" : "Add notes"}
            </Button>
          )}
        </div>
        {action === "notes" ? (
          <form
            className="mt-3 rounded-lg bg-background p-3"
            onSubmit={(event) => {
              event.preventDefault();
              void run(
                () =>
                  updateReservationNotes(reservation.id, notes.trim() || null),
                "Internal notes updated.",
              );
            }}
          >
            <Field label="Internal notes">
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                maxLength={2000}
                rows={5}
                className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              />
            </Field>
            <p className="mt-1 text-right text-xs text-muted-foreground">
              {notes.length}/2000
            </p>
            <ActionButtons
              disabled={submitting}
              onCancel={() => setAction(null)}
              label="Save notes"
            />
          </form>
        ) : (
          <p className="mt-2 whitespace-pre-wrap text-sm text-foreground-muted">
            {reservation.internalNotes ?? "No internal notes."}
          </p>
        )}
      </section>
      {showActionSection && (
        <section className="mt-6 border-t border-border-soft pt-5">
          {notice && (
            <p
              role="status"
              className="mb-3 rounded-lg bg-primary-soft px-3 py-2 text-sm"
            >
              {notice}
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="mb-3 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            {canAssignUnits && (
              <Button
                size="sm"
                variant={assignmentNeeded ? "primary" : "secondary"}
                onClick={() => void openAssignments()}
              >
                Assign units
              </Button>
            )}
            {canShowDeadline && (
              <Button
                size="sm"
                variant={
                  deadlineUrgent && !assignmentNeeded ? "primary" : "secondary"
                }
                onClick={() => {
                  setAction("deadline");
                  setError(null);
                }}
              >
                Extend deadline
              </Button>
            )}
            {canChangeStatus && (
              <ActionButton
                action="status"
                size="sm"
                onClick={() => {
                  setAction("status");
                  setError(null);
                }}
              >
                Change status
              </ActionButton>
            )}
            {canStartCancellation && (
              <ActionButton
                action="cancel"
                size="sm"
                onClick={() => {
                  setAction("cancel");
                  setCancelPreview(null);
                  setAgreedRefundAmount("");
                  setReason("");
                  setGuestMessageValue("");
                  setError(null);
                }}
              >
                Cancel booking
              </ActionButton>
            )}
            {canStartAmendment && (
              <ActionButton
                action="edit"
                size="sm"
                onClick={() => setAmendmentOpen(true)}
              >
                Amend booking
              </ActionButton>
            )}
            {canPlaceRevisionHold && (
              <ActionButton
                action="edit"
                size="sm"
                onClick={() => {
                  setAction("hold");
                  setReason("");
                  setGuestMessageValue("");
                  setAttempt(null);
                  setError(null);
                }}
              >
                Place revision hold
              </ActionButton>
            )}
          </div>

          {action === "status" && (
            <form
              className="mt-4 rounded-lg bg-background p-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (status)
                  void run(
                    () => updateReservationStatus(reservation.id, status),
                    `Status changed to ${statusLabels[status].toLowerCase()}.`,
                  );
              }}
            >
              <Field label="New status" required>
                <select
                  value={status}
                  onChange={(event) =>
                    setStatus(
                      event.target.value as MutableReservationStatus | "",
                    )
                  }
                  className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                >
                  <option value="">Select status</option>
                  {transitions.map((value) => (
                    <option key={value} value={value}>
                      {statusLabels[value]}
                    </option>
                  ))}
                </select>
              </Field>
              {status === "CONFIRMED" && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Confirmation requires a verified deposit. Reservations with
                  accommodation must also have every required unit available.
                </p>
              )}
              <ActionButtons
                disabled={submitting || !status}
                onCancel={() => setAction(null)}
                label="Update status"
              />
            </form>
          )}

          {action === "deadline" && (
            <form
              className="mt-4 space-y-3 rounded-lg bg-background p-3"
              onSubmit={(event) => {
                event.preventDefault();
                void run(
                  () =>
                    extendPaymentDeadline(reservation.id, {
                      paymentDeadline: new Date(deadline).toISOString(),
                      reason: reason.trim(),
                    }),
                  "Payment deadline extended.",
                );
              }}
            >
              <Field label="New payment deadline" required>
                <Input
                  type="datetime-local"
                  value={deadline}
                  onChange={(event) => setDeadline(event.target.value)}
                  required
                />
              </Field>
              <Field label="Reason" required>
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  minLength={1}
                  maxLength={500}
                  rows={3}
                  required
                  className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                />
              </Field>
              <p className="text-xs text-muted-foreground">
                The new deadline must be later than the current deadline and
                current time, and no more than 30 days away.
              </p>
              <ActionButtons
                disabled={submitting || !deadline || !reason.trim()}
                onCancel={() => setAction(null)}
                label="Extend deadline"
              />
            </form>
          )}

          {action === "cancel" && (
            <form
              className="mt-4 space-y-3 rounded-lg bg-background p-3"
              onSubmit={(event) => {
                event.preventDefault();
                if (cancelPreview) void applyCancellation();
                else void previewCancellation();
              }}
            >
              <Field label="Internal reason" required>
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  minLength={1}
                  maxLength={1000}
                  rows={3}
                  required
                  className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                />
              </Field>
              <Field label="Guest-facing message" required>
                <textarea
                  value={guestMessageValue}
                  onChange={(event) => setGuestMessageValue(event.target.value)}
                  minLength={1}
                  maxLength={1000}
                  rows={3}
                  required
                  className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                />
              </Field>
              {cancelPreview && (
                <>
                  <div className="rounded-lg border border-border-soft bg-surface px-3 py-3 text-sm">
                    <p className="font-semibold">Server cancellation quote</p>
                    <dl className="mt-2 grid gap-2 sm:grid-cols-3">
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          Applied fee
                        </dt>
                        <dd className="font-medium">
                          {money(cancelPreview.feeQuote.appliedFee)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          Maximum refund
                        </dt>
                        <dd className="font-medium">
                          {money(cancelPreview.maximumRefund)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          Balance due
                        </dt>
                        <dd className="font-medium">
                          {money(cancelPreview.balanceDue)}
                        </dd>
                      </div>
                    </dl>
                    <p className="mt-3 text-xs text-muted-foreground">
                      This quote expires at {cancelPreview.expiresAt}. Review it
                      again if the cancellation conflicts with the current
                      booking version.
                    </p>
                  </div>
                  <Field label="Agreed refund amount" required>
                    <Input
                      value={agreedRefundAmount}
                      onChange={(event) => {
                        setAgreedRefundAmount(event.target.value);
                        setAttempt(null);
                      }}
                      inputMode="decimal"
                      placeholder="0.00"
                      required
                    />
                  </Field>
                </>
              )}
              <ActionButtons
                disabled={
                  submitting ||
                  !reason.trim() ||
                  !guestMessageValue.trim() ||
                  (Boolean(cancelPreview) && !agreedRefundAmount.trim())
                }
                onCancel={() => {
                  setAction(null);
                  setCancelPreview(null);
                }}
                label={
                  cancelPreview ? "Submit cancellation" : "Preview cancellation"
                }
              />
            </form>
          )}

          {action === "hold" && (
            <form
              className="mt-4 space-y-3 rounded-lg bg-background p-3"
              onSubmit={(event) => {
                event.preventDefault();
                void applyRevisionHold();
              }}
            >
              <p className="text-sm text-muted-foreground">
                A revision hold preserves the current booking while marking it
                for guest contact. It must be resolved before check-in.
              </p>
              <Field label="Internal reason" required>
                <textarea
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  minLength={1}
                  maxLength={1000}
                  rows={3}
                  required
                  className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                />
              </Field>
              <Field label="Guest-facing message" required>
                <textarea
                  value={guestMessageValue}
                  onChange={(event) => setGuestMessageValue(event.target.value)}
                  minLength={1}
                  maxLength={1000}
                  rows={3}
                  required
                  className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                />
              </Field>
              <ActionButtons
                disabled={
                  submitting || !reason.trim() || !guestMessageValue.trim()
                }
                onCancel={() => setAction(null)}
                label="Place revision hold"
              />
            </form>
          )}

          {action === "assignments" && (
            <form
              className="mt-4 rounded-lg bg-background p-3"
              onSubmit={(event: FormEvent) => {
                event.preventDefault();
                const assignments =
                  reservation.package.accommodationRequirements.map((item) => ({
                    accommodationTypeId: item.accommodationTypeId,
                    unitIds: selectedUnits[item.accommodationTypeId] ?? [],
                  }));
                void run(
                  () =>
                    replaceReservationAssignments(reservation.id, assignments),
                  "Physical-unit assignments updated.",
                );
              }}
            >
              {unitsLoading ? (
                <p
                  role="status"
                  className="py-6 text-center text-sm text-muted-foreground"
                >
                  Loading active physical units…
                </p>
              ) : (
                <div className="space-y-4">
                  {reservation.package.accommodationRequirements.map(
                    (requirement) => (
                      <fieldset key={requirement.accommodationTypeId}>
                        <legend className="text-sm font-semibold">
                          {requirement.accommodationTypeName}{" "}
                          <span className="font-normal text-muted-foreground">
                            (
                            {
                              (
                                selectedUnits[
                                  requirement.accommodationTypeId
                                ] ?? []
                              ).length
                            }{" "}
                            of {requirement.quantity})
                          </span>
                        </legend>
                        <div className="mt-2 grid gap-2 sm:grid-cols-2">
                          {(units[requirement.accommodationTypeId] ?? []).map(
                            (unit) => {
                              const checked = (
                                selectedUnits[
                                  requirement.accommodationTypeId
                                ] ?? []
                              ).includes(unit.id);
                              const full =
                                (
                                  selectedUnits[
                                    requirement.accommodationTypeId
                                  ] ?? []
                                ).length >= requirement.quantity;
                              return (
                                <label
                                  key={unit.id}
                                  className="flex items-start gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    disabled={!checked && full}
                                    onChange={() =>
                                      toggleUnit(
                                        requirement.accommodationTypeId,
                                        unit.id,
                                        requirement.quantity,
                                      )
                                    }
                                    className="mt-0.5"
                                  />
                                  <span>
                                    <b>{unit.code}</b>
                                    <span className="block text-xs text-muted-foreground">
                                      {unit.name}
                                    </span>
                                  </span>
                                </label>
                              );
                            },
                          )}
                          {(units[requirement.accommodationTypeId] ?? [])
                            .length === 0 && (
                            <p className="text-sm text-muted-foreground">
                              No active units are available in this type.
                            </p>
                          )}
                        </div>
                      </fieldset>
                    ),
                  )}
                </div>
              )}
              <p className="mt-3 text-xs text-muted-foreground">
                This replaces the complete assignment set. The backend performs
                the final overlap and availability check.
              </p>
              <ActionButtons
                disabled={submitting || unitsLoading}
                onCancel={() => setAction(null)}
                label="Save assignments"
              />
            </form>
          )}
        </section>
      )}
      {amendmentOpen && (
        <ReservationAmendmentDialog
          reservation={reservation}
          onClose={() => setAmendmentOpen(false)}
          onUpdated={onUpdated}
        />
      )}
    </>
  );
}

function ActionButtons({
  disabled,
  label,
  onCancel,
}: {
  disabled: boolean;
  label: string;
  onCancel: () => void;
}) {
  return (
    <div className="mt-4 flex justify-end gap-2">
      <Button variant="ghost" onClick={onCancel} disabled={disabled}>
        Cancel
      </Button>
      <Button type="submit" disabled={disabled}>
        {disabled ? "Working…" : label}
      </Button>
    </div>
  );
}
