"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useState,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { ActionButton, Button, Dialog, Field, Input } from "@/components/ui";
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
  getReservation,
  updateReservationNotes,
} from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";
import { ReservationAmendmentDialog } from "./reservation-amendment-dialog";

type Action = "notes" | "cancel" | "hold";

export type ReservationActionHandlers = {
  amendBooking: () => void;
  placeRevisionHold: () => void;
  cancelBooking: () => void;
};

type ReservationActionsProps = {
  onAssignUnits?: () => void;
  onBusyChange?: (busy: boolean) => void;
  showInternalNotes?: boolean;
  showActionLabels?: boolean;
  showInlineActions?: boolean;
  reservation: StaffReservation;
  onUpdated: (reservation: StaffReservation) => void;
};

function mutationError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The request could not be completed. Please try again.";
  if (error.status === 403)
    return "You do not have permission to perform this action.";
  if (error.status === 409)
    return `${error.message} The reservation has been reloaded; review its current state before retrying.`;
  if (error.status === 429) return "Too many requests. Please try again later.";
  if (error.status === 503)
    return "The reservation service is temporarily unavailable.";
  return error.message;
}

function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}

export const ReservationActions = forwardRef<
  ReservationActionHandlers,
  ReservationActionsProps
>(function ReservationActions(
  {
    reservation,
    onUpdated,
    onAssignUnits,
    showActionLabels = false,
    showInternalNotes = true,
    showInlineActions = true,
    onBusyChange,
  },
  ref,
) {
  const { user } = useAuth();
  const canUpdate = hasPermission(user, permissions.reservationsUpdate);
  const canCancel = hasPermission(user, permissions.reservationsCancel);
  const canAmend = hasPermission(user, permissions.reservationsAmend);
  const canAssign = hasPermission(user, permissions.reservationsAssign);
  const [action, setAction] = useState<Action | null>(null);
  const [notes, setNotes] = useState(reservation.internalNotes ?? "");
  const [reason, setReason] = useState("");
  const [guestMessageValue, setGuestMessageValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    onBusyChange?.(submitting);
  }, [submitting, onBusyChange]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [amendmentOpen, setAmendmentOpen] = useState(false);
  const [cancelPreview, setCancelPreview] =
    useState<BookingChangePreview | null>(null);
  const [agreedRefundAmount, setAgreedRefundAmount] = useState("");
  const [attempt, setAttempt] = useState<IdempotencyAttempt | null>(null);

  useEffect(() => {
    setNotes(reservation.internalNotes ?? "");
    setCancelPreview(null);
    setAgreedRefundAmount("");
    setAttempt(null);
  }, [reservation]);

  const openAmendment = useCallback(() => {
    setNotice(null);
    setAmendmentOpen(true);
  }, []);

  const openInternalNotes = useCallback(() => {
    setNotes(reservation.internalNotes ?? "");
    setAction("notes");
    setError(null);
  }, [reservation.internalNotes]);

  const openRevisionHold = useCallback(() => {
    setAction("hold");
    setReason("");
    setGuestMessageValue("");
    setAttempt(null);
    setError(null);
  }, []);

  const openCancellation = useCallback(() => {
    setAction("cancel");
    setCancelPreview(null);
    setAgreedRefundAmount("");
    setReason("");
    setGuestMessageValue("");
    setError(null);
  }, []);

  useImperativeHandle(
    ref,
    () => ({
      amendBooking: openAmendment,
      placeRevisionHold: openRevisionHold,
      cancelBooking: openCancellation,
    }),
    [openAmendment, openCancellation, openRevisionHold],
  );

  async function run(task: () => Promise<StaffReservation>) {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await task();
      onUpdated(updated);
      setAction(null);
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

  const canAssignUnits =
    canAssign &&
    reservation.package.accommodationRequirements.length > 0 &&
    reservation.status === "CONFIRMED";
  const canStartCancellation = canCancel && reservation.status === "CONFIRMED";
  const canStartAmendment = canAmend && reservation.status === "CONFIRMED";
  const canPlaceRevisionHold =
    canAmend &&
    reservation.changeStatus === "NONE" &&
    reservation.status === "CONFIRMED";
  const hasInlineActions =
    (canAssignUnits && Boolean(onAssignUnits)) ||
    canStartCancellation ||
    canStartAmendment ||
    canPlaceRevisionHold;
  const showActionSection =
    (showInlineActions && hasInlineActions) ||
    Boolean(notice || (error && action !== "cancel" && action !== "hold")) ||
    action === "cancel" ||
    action === "hold";

  const actionControls = (
    <div className="flex flex-wrap gap-2">
      {canAssignUnits && onAssignUnits && (
        <Button size="sm" variant="secondary" onClick={onAssignUnits}>
          Assign units
        </Button>
      )}
      {canStartAmendment && (
        <ActionButton
          action="amend"
          iconOnly={!showActionLabels}
          size="sm"
          onClick={openAmendment}
        >
          Amend booking
        </ActionButton>
      )}
      {canPlaceRevisionHold && (
        <ActionButton
          action="revisionHold"
          iconOnly={!showActionLabels}
          size="sm"
          onClick={openRevisionHold}
        >
          Place revision hold
        </ActionButton>
      )}
      {canStartCancellation && (
        <ActionButton
          action="cancelBooking"
          size="sm"
          onClick={openCancellation}
        >
          Cancel booking
        </ActionButton>
      )}
    </div>
  );
  return (
    <>
      {showInternalNotes && (
        <section className="mt-6 border-t border-border-soft pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">Internal notes</h3>
              <p className="mt-1 text-xs text-muted-foreground">
                {reservation.internalNotes
                  ? "Saved staff note"
                  : "No internal notes saved"}
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={openInternalNotes}>
              {canUpdate
                ? reservation.internalNotes
                  ? "Edit notes"
                  : "Add notes"
                : "View notes"}
            </Button>
          </div>
          {action === "notes" && (
            <Dialog
              title="Internal notes"
              size="md"
              onClose={() => {
                if (!submitting) {
                  setAction(null);
                  setError(null);
                }
              }}
            >
              {error && (
                <p
                  role="alert"
                  className="mb-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
                >
                  {error}
                </p>
              )}
              {canUpdate ? (
                <form
                  className="rounded-lg bg-background p-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void run(() =>
                      updateReservationNotes(
                        reservation.id,
                        notes.trim() || null,
                      ),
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
                <p className="whitespace-pre-wrap rounded-lg bg-background p-3 text-sm text-foreground-muted">
                  {reservation.internalNotes ?? "No internal notes."}
                </p>
              )}
            </Dialog>
          )}
        </section>
      )}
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
          {error && action !== "cancel" && action !== "hold" && (
            <p
              role="alert"
              className="mb-3 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          {showInlineActions && showActionLabels && (
            <h3 className="mb-4 text-sm font-semibold">Booking actions</h3>
          )}
          {showInlineActions && actionControls}

          {action === "cancel" && (
            <Dialog
              title="Cancel booking"
              size="md"
              onClose={() => {
                if (!submitting) {
                  setAction(null);
                  setCancelPreview(null);
                  setError(null);
                }
              }}
            >
              {error && (
                <p
                  role="alert"
                  className="mb-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
                >
                  {error}
                </p>
              )}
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
                    onChange={(event) =>
                      setGuestMessageValue(event.target.value)
                    }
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
                        This quote expires at {cancelPreview.expiresAt}. Review
                        it again if the cancellation conflicts with the current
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
                    setError(null);
                  }}
                  cancelDisabled={submitting}
                  label={
                    cancelPreview
                      ? "Submit cancellation"
                      : "Preview cancellation"
                  }
                />
              </form>
            </Dialog>
          )}

          {action === "hold" && (
            <Dialog
              title="Place revision hold"
              size="md"
              onClose={() => {
                if (!submitting) {
                  setAction(null);
                  setError(null);
                }
              }}
            >
              {error && (
                <p
                  role="alert"
                  className="mb-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
                >
                  {error}
                </p>
              )}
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
                    onChange={(event) =>
                      setGuestMessageValue(event.target.value)
                    }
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
                  onCancel={() => {
                    setAction(null);
                    setError(null);
                  }}
                  cancelDisabled={submitting}
                  label="Place revision hold"
                />
              </form>
            </Dialog>
          )}
        </section>
      )}
      {amendmentOpen && (
        <ReservationAmendmentDialog
          reservation={reservation}
          onClose={() => setAmendmentOpen(false)}
          onUpdated={onUpdated}
          onNotice={setNotice}
        />
      )}
    </>
  );
});

function ActionButtons({
  cancelDisabled,
  disabled,
  label,
  onCancel,
}: {
  cancelDisabled?: boolean;
  disabled: boolean;
  label: string;
  onCancel: () => void;
}) {
  const resolvedCancelDisabled = cancelDisabled ?? disabled;
  return (
    <div className="mt-4 flex justify-end gap-2">
      <Button
        variant="ghost"
        onClick={onCancel}
        disabled={resolvedCancelDisabled}
      >
        Cancel
      </Button>
      <Button type="submit" disabled={disabled}>
        {disabled ? "Working…" : label}
      </Button>
    </div>
  );
}
