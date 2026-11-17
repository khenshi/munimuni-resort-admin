"use client";

import { voucherConflictMessage } from "@/lib/vouchers/conflicts";
import { VoucherPricingEvidence } from "@/components/booking/voucher-pricing-evidence";
import { useEffect, useState, type FormEvent } from "react";
import { BookingExtrasPicker } from "@/components/booking/booking-extras-picker";
import { PricingBreakdownList } from "@/components/booking/pricing-breakdown";
import { usePublicBookingExtras } from "@/components/booking/use-public-booking-extras";
import { Button, Dialog, Field, Input } from "@/components/ui";
import {
  ApiRequestError,
  getIdempotencyAttempt,
  type IdempotencyAttempt,
} from "@/lib/api";
import { amendReservation, previewBookingChange } from "@/lib/booking-changes";
import type {
  BookingChangePreview,
  BookingRefundTiming,
} from "@/lib/booking-changes/types";
import type { BookingExtraSelection } from "@/lib/booking-extras";
import { listPublicPackages } from "@/lib/catalog/public-catalog-api";
import type { PackageType, PublicPackage } from "@/lib/catalog/types";
import { getReservation } from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";
import { PackagePicker } from "./package-picker";

function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}

function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

const refundTimingLabels: Record<BookingRefundTiming, string> = {
  NOW: "Now - staff may record the refund immediately",
  CHECK_IN_DAY: "Check-in day - staff may record it on check-in day",
};

function actionError(error: unknown): string {
  const conflict = voucherConflictMessage(error, true);
  if (conflict) return conflict;
  if (!(error instanceof ApiRequestError))
    return "The booking amendment could not be completed. Please try again.";
  if (error.status === 403)
    return "You do not have permission to amend this booking.";
  if (error.status === 409)
    return `${error.message} Review the refreshed booking before trying again.`;
  if (error.status === 429) return "Too many requests. Please try again later.";
  if (error.status === 503)
    return "Booking amendments are temporarily unavailable.";
  return error.message;
}

function initialExtras(reservation: StaffReservation): BookingExtraSelection[] {
  return reservation.extras.map((extra) => ({
    extraId: extra.id,
    ...(extra.pricingMode === "PER_QUANTITY" && {
      quantity: extra.quantity,
    }),
  }));
}

function capGuestCount(value: string, maxGuests: number | null): string {
  const count = Number(value);
  return maxGuests !== null && Number.isFinite(count) && count > maxGuests
    ? String(maxGuests)
    : value;
}

function nextCalendarDate(value: string): string {
  const date = new Date(value + "T00:00:00Z");
  if (Number.isNaN(date.getTime())) return value;
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

export function ReservationAmendmentDialog({
  reservation,
  onClose,
  onUpdated,
  onNotice,
}: {
  reservation: StaffReservation;
  onClose: () => void;
  onUpdated: (reservation: StaffReservation) => void;
  onNotice?: (message: string) => void;
}) {
  const [packages, setPackages] = useState<PublicPackage[]>([]);
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogRetry, setCatalogRetry] = useState(0);
  const [packageType, setPackageType] = useState<PackageType>(
    reservation.package.type,
  );
  const [packageId, setPackageId] = useState(reservation.package.id);
  const [selectedExtras, setSelectedExtras] = useState<BookingExtraSelection[]>(
    initialExtras(reservation),
  );
  const [startDate, setStartDate] = useState(reservation.stay.startDate);
  const [endDate, setEndDate] = useState(reservation.stay.endDate);
  const [guestCount, setGuestCount] = useState(
    String(reservation.stay.guestCount),
  );
  const [guest, setGuest] = useState({
    firstName: reservation.contact.firstName,
    lastName: reservation.contact.lastName,
    email: reservation.contact.email ?? "",
    phone: reservation.contact.phone,
    specialRequests: reservation.specialRequests ?? "",
  });
  const [voucherCode, setVoucherCode] = useState(
    reservation.pricing.voucher?.code ?? "",
  );
  const [preview, setPreview] = useState<BookingChangePreview | null>(null);
  const [internalReason, setInternalReason] = useState("");
  const [guestMessage, setGuestMessage] = useState("");
  const [refundTiming, setRefundTiming] = useState<BookingRefundTiming | "">(
    "",
  );
  const [confirmedQuote, setConfirmedQuote] = useState(false);
  const [attempt, setAttempt] = useState<IdempotencyAttempt | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const extraOptions = usePublicBookingExtras(packageType);
  const candidates = packages.filter((item) => item.type === packageType);
  const selectedPackage = packages.find((item) => item.id === packageId);
  const packageMaxGuests =
    typeof selectedPackage?.maxGuests === "number"
      ? selectedPackage.maxGuests
      : null;
  const packageIncludedGuests =
    typeof selectedPackage?.includedGuests === "number"
      ? selectedPackage.includedGuests
      : null;
  const numericGuestCount = Number(guestCount);
  const exceedsPackageLimit =
    packageMaxGuests !== null &&
    Number.isInteger(numericGuestCount) &&
    numericGuestCount > packageMaxGuests;
  const guestCountError =
    exceedsPackageLimit
      ? `This package allows up to ${packageMaxGuests} guests. Reduce the guest count before previewing.`
      : undefined;
  const guestCountNotice =
    packageIncludedGuests !== null &&
    Number.isInteger(numericGuestCount) &&
    numericGuestCount > packageIncludedGuests
      ? `This package includes ${packageIncludedGuests} guests. Additional guests will be priced in the server quote${packageMaxGuests === null ? "" : `, up to ${packageMaxGuests} guests total`}.`
      : undefined;
  const guestInputMax = packageMaxGuests ?? 1000;
  const requiresEmail = reservation.bookingType !== "WALK_IN";
  const departureError =
    packageType === "OVERNIGHT" &&
    /^\d{4}-\d{2}-\d{2}$/.test(startDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(endDate) &&
    endDate <= startDate
      ? endDate < startDate
        ? "Departure date cannot be before arrival date."
        : "Departure date must be after the arrival date."
      : undefined;

  useEffect(() => {
    let alive = true;
    async function loadPackages() {
      setLoadingPackages(true);
      setCatalogError(null);
      try {
        const first = await listPublicPackages({ limit: 100 });
        const entries = [...first.data];
        for (let page = 2; page <= first.pagination.totalPages; page++) {
          entries.push(
            ...(await listPublicPackages({ page, limit: 100 })).data,
          );
        }
        if (alive) setPackages(entries);
      } catch (caught) {
        if (alive)
          setCatalogError(
            caught instanceof ApiRequestError
              ? caught.message
              : "Packages could not be loaded. Try again.",
          );
      } finally {
        if (alive) setLoadingPackages(false);
      }
    }
    void loadPackages();
    return () => {
      alive = false;
    };
  }, [catalogRetry]);

  function setGuestField(key: keyof typeof guest, value: string) {
    setGuest((current) => ({ ...current, [key]: value }));
  }

  function selectPackageType(next: PackageType) {
    if (next === packageType) return;
    setPackageType(next);
    setPackageId("");
    setSelectedExtras([]);
    setPreview(null);
    setRefundTiming("");
    setConfirmedQuote(false);
    setAttempt(null);
  }

  function resetPreview() {
    setPreview(null);
    setRefundTiming("");
    setConfirmedQuote(false);
    setAttempt(null);
    setError(null);
  }

  function details() {
    const count = Number(guestCount);
    if (!packageId) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return null;
    if (packageType === "OVERNIGHT" && !/^\d{4}-\d{2}-\d{2}$/.test(endDate))
      return null;
    if (packageType === "OVERNIGHT" && endDate <= startDate) return null;
    if (!Number.isInteger(count) || count < 1 || count > 1000) return null;
    if (guestCountError) return null;
    if (
      !guest.firstName.trim() ||
      !guest.lastName.trim() ||
      !guest.phone.trim()
    )
      return null;
    if (requiresEmail && !guest.email.trim()) return null;
    return {
      packageId,
      startDate,
      ...(packageType === "OVERNIGHT" && { endDate }),
      guestCount: count,
      firstName: guest.firstName.trim(),
      lastName: guest.lastName.trim(),
      email: guest.email.trim().toLowerCase() || null,
      phone: guest.phone.trim(),
      specialRequests: guest.specialRequests.trim() || null,
      selectedExtras,
      voucherCode: voucherCode.trim().toUpperCase() || null,
    };
  }

  async function previewAmendment(event: FormEvent) {
    event.preventDefault();
    if (departureError) {
      setError(departureError);
      return;
    }
    const input = details();
    if (!input) {
      setError(
        "Complete the package, dates, guest count, contact details, and any required email before previewing.",
      );
      return;
    }
    if (submitting) return;
    setPreview(null);
    setRefundTiming("");
    setConfirmedQuote(false);
    setSubmitting(true);
    setError(null);
    try {
      const nextPreview = await previewBookingChange(reservation.id, {
        kind: "AMENDMENT",
        paymentOption: "DOWNPAYMENT",
        details: input,
      });
      setPreview(nextPreview);
      setRefundTiming(nextPreview.refundTiming ?? "");
      setConfirmedQuote(false);
      setAttempt(null);
    } catch (caught) {
      setError(actionError(caught));
    } finally {
      setSubmitting(false);
    }
  }

  async function submitAmendment(event: FormEvent) {
    event.preventDefault();
    if (submitting || !preview || !confirmedQuote) return;
    if (preview.refundTimingOptions.length > 0 && !refundTiming) {
      setError("Choose when the refund should be recorded before submitting.");
      return;
    }
    const internal = internalReason.trim();
    const message = guestMessage.trim();
    setSubmitting(true);
    setError(null);
    const nextAttempt = getIdempotencyAttempt(
      attempt,
      JSON.stringify({
        reservationId: reservation.id,
        previewToken: preview.previewToken,
        internalReason: internal,
        guestMessage: message,
        agreedRefundAmount: preview.feeQuote.netRefund,
        refundTiming,
      }),
    );
    setAttempt(nextAttempt);
    try {
      const change = await amendReservation(reservation.id, {
        previewToken: preview.previewToken,
        internalReason: internal,
        guestMessage: message,
        agreedRefundAmount: preview.feeQuote.netRefund,
        idempotencyKey: nextAttempt.key,
        ...(refundTiming ? { refundTiming } : {}),
      });
      onUpdated(await getReservation(reservation.id));
      if (change.status === "AWAITING_PAYMENT") {
        onNotice?.(
          "Amendment recorded and awaiting payment. The original booking remains unchanged until payment is approved.",
        );
      }
      onClose();
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409) {
        setPreview(null);
        setConfirmedQuote(false);
        setAttempt(null);
        try {
          onUpdated(await getReservation(reservation.id));
        } catch {
          setError(actionError(caught));
        }
      }
      setError(actionError(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      title="Amend booking"
      size="2xl"
      onClose={() => {
        if (!submitting) onClose();
      }}
      description={
        <>
          <span>{reservation.bookingReference}</span>
          <span>Current version {reservation.bookingVersion}</span>
        </>
      }
    >
      {error && (
        <p
          role="alert"
          className="mb-5 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {!preview ? (
        <form className="space-y-5" onSubmit={previewAmendment}>
          <fieldset
            disabled={submitting || loadingPackages}
            className="space-y-5"
          >
            <div>
              <p className="mb-1.5 text-[12.5px] font-semibold text-foreground-soft">
                Package type
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(["DAY_TOUR", "OVERNIGHT"] as const).map((value) => (
                  <Button
                    key={value}
                    type="button"
                    variant={
                      packageType === value ? "soft-primary" : "secondary"
                    }
                    aria-pressed={packageType === value}
                    onClick={() => selectPackageType(value)}
                  >
                    {value === "DAY_TOUR" ? "Day tour" : "Overnight"}
                  </Button>
                ))}
              </div>
            </div>
            {loadingPackages ? (
              <p role="status" className="text-sm text-muted-foreground">
                Loading packages…
              </p>
            ) : catalogError ? (
              <div className="space-y-2">
                <p role="alert" className="text-sm text-destructive">
                  {catalogError}
                </p>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setCatalogRetry((value) => value + 1)}
                >
                  Retry packages
                </Button>
              </div>
            ) : (
              <PackagePicker
                key={packageType}
                packages={candidates}
                value={packageId}
                onChange={(value) => {
                  const nextPackage = packages.find(
                    (item) => item.id === value,
                  );
                  setPackageId(value);
                  setGuestCount((current) =>
                    capGuestCount(
                      current,
                      typeof nextPackage?.maxGuests === "number"
                        ? nextPackage.maxGuests
                        : null,
                    ),
                  );
                  resetPreview();
                }}
                disabled={submitting}
              />
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Arrival" required>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(event) => {
                    setStartDate(event.target.value);
                    resetPreview();
                  }}
                  required
                />
              </Field>
              {packageType === "OVERNIGHT" && (
                <Field label="Departure" required error={departureError}>
                  <Input
                    type="date"
                    value={endDate}
                    min={startDate ? nextCalendarDate(startDate) : undefined}
                    aria-invalid={!!departureError}
                    onChange={(event) => {
                      setEndDate(event.target.value);
                      resetPreview();
                    }}
                    required
                  />
                </Field>
              )}
              <Field label="Guests" required error={guestCountError}>
                <Input
                  type="number"
                  min={1}
                  max={guestInputMax}
                  step={1}
                  aria-invalid={!!guestCountError}
                  value={guestCount}
                  onChange={(event) => {
                    setGuestCount(
                      capGuestCount(event.target.value, packageMaxGuests),
                    );
                    resetPreview();
                  }}
                  required
                />
                {guestCountNotice && !guestCountError && (
                  <span className="mt-1.5 block text-xs font-normal text-muted-foreground">
                    {guestCountNotice}
                  </span>
                )}
              </Field>
            </div>
            <Field label="Voucher code">
              <div className="flex items-end gap-2">
                <Input
                  className="min-w-0 flex-1"
                  value={voucherCode}
                  disabled={submitting}
                  onChange={(event) => {
                    resetPreview();
                    setVoucherCode(event.target.value.toUpperCase());
                  }}
                />
                <Button
                  type="submit"
                  variant="secondary"
                  className="shrink-0"
                  disabled={submitting}
                >
                  Apply voucher
                </Button>
              </div>
            </Field>
            <BookingExtrasPicker
              extras={extraOptions.extras}
              selected={selectedExtras}
              loading={extraOptions.loading}
              error={extraOptions.error}
              disabled={submitting}
              onRetry={extraOptions.retry}
              onChange={(value) => {
                setSelectedExtras(value);
                resetPreview();
              }}
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="First name" required>
                <Input
                  value={guest.firstName}
                  onChange={(event) =>
                    setGuestField("firstName", event.target.value)
                  }
                  required
                />
              </Field>
              <Field label="Last name" required>
                <Input
                  value={guest.lastName}
                  onChange={(event) =>
                    setGuestField("lastName", event.target.value)
                  }
                  required
                />
              </Field>
              <Field label="Email" required={requiresEmail}>
                <Input
                  type="email"
                  value={guest.email}
                  onChange={(event) =>
                    setGuestField("email", event.target.value)
                  }
                  required={requiresEmail}
                />
              </Field>
              <Field label="Phone" required>
                <Input
                  value={guest.phone}
                  onChange={(event) =>
                    setGuestField("phone", event.target.value)
                  }
                  required
                />
              </Field>
            </div>
            <Field label="Special requests">
              <textarea
                value={guest.specialRequests}
                onChange={(event) =>
                  setGuestField("specialRequests", event.target.value)
                }
                maxLength={2000}
                rows={3}
                className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              />
            </Field>
          </fieldset>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={
                submitting ||
                loadingPackages ||
                !!catalogError ||
                !packageId ||
                !!guestCountError
              }
            >
              {submitting ? "Getting quote…" : "Preview amendment"}
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-5">
          <section className="rounded-xl border border-border bg-background p-4">
            <h3 className="text-sm font-semibold">Server amendment quote</h3>
            <dl className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-xs text-muted-foreground">
                  Revised charges
                </dt>
                <dd className="font-medium">
                  {money(preview.feeQuote.revisedCharges)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">
                  Revised payable
                </dt>
                <dd className="font-medium">
                  {money(preview.feeQuote.revisedPayable)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Net refund</dt>
                <dd className="font-medium">
                  {money(preview.feeQuote.netRefund)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Balance due</dt>
                <dd className="font-medium">
                  {money(preview.feeQuote.balanceDue)}
                </dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">
              Quote expires at {dateTime(preview.expiresAt)}. Approval records
              this obligation; it does not record a refund payout.
            </p>
          </section>
          {preview.proposal && (
            <section className="rounded-xl border border-border bg-background p-4">
              <h3 className="text-sm font-semibold">Proposed booking</h3>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Package</dt>
                  <dd className="font-medium">
                    {preview.proposal.package.name}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Stay</dt>
                  <dd className="font-medium">
                    {preview.proposal.stay.startDate} –{" "}
                    {preview.proposal.stay.endDate}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Guests</dt>
                  <dd className="font-medium">
                    {preview.proposal.stay.guestCount}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Total</dt>
                  <dd className="font-medium">
                    {money(preview.proposal.pricing.totalAmount)}
                  </dd>
                </div>
              </dl>
              <VoucherPricingEvidence pricing={preview.proposal.pricing} />
              <PricingBreakdownList
                breakdown={preview.proposal.pricing.breakdown}
                title="Proposed server pricing breakdown"
              />
            </section>
          )}
          <form className="space-y-3" onSubmit={submitAmendment}>
            <Field label="Internal reason" required>
              <textarea
                value={internalReason}
                onChange={(event) => setInternalReason(event.target.value)}
                minLength={1}
                maxLength={1000}
                rows={3}
                required
                className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              />
            </Field>
            <Field label="Guest-facing message" required>
              <textarea
                value={guestMessage}
                onChange={(event) => setGuestMessage(event.target.value)}
                minLength={1}
                maxLength={1000}
                rows={3}
                required
                className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              />
            </Field>
            {preview.refundTimingOptions.length > 0 && (
              <Field label="Refund timing" required>
                <select
                  aria-label="Refund timing"
                  value={refundTiming}
                  onChange={(event) => {
                    const selected = preview.refundTimingOptions.find(
                      (option) => option === event.target.value,
                    );
                    setRefundTiming(selected ?? "");
                    setAttempt(null);
                    setError(null);
                  }}
                  disabled={submitting}
                  required
                  className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-sm"
                >
                  <option value="">
                    Choose when the refund should be recorded
                  </option>
                  {preview.refundTimingOptions.map((option) => (
                    <option key={option} value={option}>
                      {refundTimingLabels[option]}
                    </option>
                  ))}
                </select>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  This sets when the refund becomes eligible to be recorded; it
                  does not send the payout automatically.
                </p>
              </Field>
            )}
            <label className="flex items-start gap-2 rounded-lg border border-border-soft bg-background px-3 py-3 text-sm">
              <input
                type="checkbox"
                checked={confirmedQuote}
                onChange={(event) => setConfirmedQuote(event.target.checked)}
                className="mt-0.5"
              />
              <span>
                I confirm the server-quoted net refund of{" "}
                <b>{money(preview.feeQuote.netRefund)}</b>. The amount is saved
                exactly as quoted.
              </span>
            </label>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={resetPreview}
                disabled={submitting}
              >
                Back to edit
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={
                  submitting ||
                  !internalReason.trim() ||
                  !guestMessage.trim() ||
                  (preview.refundTimingOptions.length > 0 && !refundTiming) ||
                  !confirmedQuote
                }
              >
                {submitting ? "Submitting…" : "Submit amendment"}
              </Button>
            </div>
          </form>
        </div>
      )}
    </Dialog>
  );
}
