"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button, Dialog, Field, Input } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { listPublicPackages } from "@/lib/catalog/public-catalog-api";
import type { PublicPackage } from "@/lib/catalog/types";
import { createReservation } from "@/lib/reservations/reservations-api";
import {
  requestPhoneVerification,
  verifyPhoneVerification,
} from "@/lib/reservations/phone-verification-api";
import type { StaffReservation } from "@/lib/reservations/types";

function getFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {};
  return Object.fromEntries(
    (error.body?.errors ?? [])
      .filter((issue) => typeof issue.path[0] === "string")
      .map((issue) => [String(issue.path[0]), issue.message]),
  );
}

function getErrorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The reservation could not be created. Please try again.";
  if (error.status === 403)
    return "You no longer have permission to create reservations.";
  if (error.status === 404)
    return "The selected package is no longer available.";
  if (error.status === 409)
    return "The package is unavailable for those dates or party size. Choose different details and try again.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The reservation service is temporarily unavailable.";
  return error.requestId
    ? `${error.message} Request ID: ${error.requestId}`
    : error.message;
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <span className="mt-1 block text-xs text-destructive">{message}</span>
  ) : null;
}

export function AddReservationDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (reservation: StaffReservation) => void;
}) {
  const [packages, setPackages] = useState<PublicPackage[]>([]);
  const [packageId, setPackageId] = useState("");
  const [loadingPackages, setLoadingPackages] = useState(true);
  const [packageError, setPackageError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [phone, setPhone] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationId, setVerificationId] = useState<string | null>(null);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(
    null,
  );
  const [requestingVerification, setRequestingVerification] = useState(false);
  const [verifyingPhone, setVerifyingPhone] = useState(false);
  const selectedPackage = packages.find((item) => item.id === packageId);

  useEffect(() => {
    setLoadingPackages(true);
    void listPublicPackages({ page: 1, limit: 100 })
      .then((result) => setPackages(result.data))
      .catch((caught: unknown) => setPackageError(getErrorMessage(caught)))
      .finally(() => setLoadingPackages(false));
  }, []);

  function handlePhoneChange(value: string) {
    setPhone(value);
    setPhoneVerified(false);
    setVerificationId(null);
    setVerificationCode("");
    setVerificationError(null);
  }

  async function requestVerification() {
    const normalizedPhone = phone.trim();
    if (normalizedPhone.length < 7) {
      setVerificationError("Enter a valid phone number first.");
      return;
    }
    setRequestingVerification(true);
    setVerificationError(null);
    try {
      const challenge = await requestPhoneVerification(normalizedPhone);
      setVerificationId(challenge.verificationId);
      setPhoneVerified(false);
      setVerificationCode("");
    } catch (caught: unknown) {
      setVerificationError(
        caught instanceof ApiRequestError
          ? caught.message
          : "The verification code could not be sent. Please try again.",
      );
    } finally {
      setRequestingVerification(false);
    }
  }

  async function verifyPhone() {
    if (!verificationId || !verificationCode.trim()) return;
    setVerifyingPhone(true);
    setVerificationError(null);
    try {
      await verifyPhoneVerification(verificationId, verificationCode.trim());
      setPhoneVerified(true);
    } catch (caught: unknown) {
      setPhoneVerified(false);
      setVerificationError(
        caught instanceof ApiRequestError
          ? caught.message
          : "The verification code is invalid or expired.",
      );
    } finally {
      setVerifyingPhone(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const startDate = String(data.get("startDate"));
    const endDate = String(data.get("endDate"));
    setError(null);
    setFieldErrors({});

    if (!phoneVerified || !verificationId) {
      setVerificationError(
        "Verify the phone number before creating the reservation.",
      );
      return;
    }

    if (selectedPackage?.type === "OVERNIGHT" && endDate <= startDate) {
      setFieldErrors({ endDate: "Checkout must be after the check-in date." });
      return;
    }

    setSubmitting(true);
    try {
      const reservation = await createReservation({
        packageId,
        startDate,
        ...(selectedPackage?.type === "OVERNIGHT" && { endDate }),
        guestCount: Number(data.get("guestCount")),
        firstName: String(data.get("firstName") || "").trim(),
        lastName: String(data.get("lastName") || "").trim(),
        email: String(data.get("email") || "").trim(),
        phone: String(data.get("phone") || "").trim(),
        phoneVerificationId: verificationId,
        specialRequests:
          String(data.get("specialRequests") || "").trim() || null,
      });
      onCreated(reservation);
    } catch (caught: unknown) {
      const fields = getFieldErrors(caught);
      setFieldErrors(fields);
      if (Object.keys(fields).length === 0) setError(getErrorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog title="Add reservation" onClose={onClose}>
      <p className="mt-0 mb-5 text-sm leading-6 text-foreground-muted">
        Create a pending reservation for a customer. Availability, pricing,
        deposit, and payment deadline are calculated by the backend.
      </p>
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error}
        </p>
      )}
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Active package" required>
          <select
            name="packageId"
            value={packageId}
            required
            disabled={loadingPackages || Boolean(packageError)}
            onChange={(event) => setPackageId(event.target.value)}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30 disabled:opacity-50"
          >
            <option value="" disabled>
              {loadingPackages ? "Loading packages…" : "Select a package"}
            </option>
            {packages.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ·{" "}
                {item.type === "DAY_TOUR" ? "Day tour" : "Overnight"}
              </option>
            ))}
          </select>
          {packageError && <FieldError message={packageError} />}
          <FieldError message={fieldErrors.packageId} />
        </Field>
        <Field label="Number of guests" required>
          <Input
            name="guestCount"
            type="number"
            min={1}
            max={selectedPackage?.maxGuests ?? undefined}
            defaultValue={1}
            required
          />
          <FieldError message={fieldErrors.guestCount} />
        </Field>
        <Field label="Start date" required>
          <Input name="startDate" type="date" required />
          <FieldError message={fieldErrors.startDate} />
        </Field>
        {selectedPackage?.type === "OVERNIGHT" && (
          <Field label="Checkout date" required>
            <Input name="endDate" type="date" required />
            <FieldError message={fieldErrors.endDate} />
          </Field>
        )}
        <Field label="First name" required>
          <Input
            name="firstName"
            autoComplete="given-name"
            maxLength={100}
            required
          />
          <FieldError message={fieldErrors.firstName} />
        </Field>
        <Field label="Last name" required>
          <Input
            name="lastName"
            autoComplete="family-name"
            maxLength={100}
            required
          />
          <FieldError message={fieldErrors.lastName} />
        </Field>
        <Field label="Email" required>
          <Input
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
          />
          <FieldError message={fieldErrors.email} />
        </Field>
        <Field label="Phone" required>
          <Input
            name="phone"
            type="tel"
            autoComplete="tel"
            maxLength={30}
            value={phone}
            onChange={(event) => handlePhoneChange(event.target.value)}
            required
          />
          <FieldError message={fieldErrors.phone} />
        </Field>
        <div className="sm:col-span-2 rounded-lg border border-border bg-background p-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1">
              <Field label="Phone verification code" required>
                <Input
                  value={verificationCode}
                  onChange={(event) => setVerificationCode(event.target.value)}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  minLength={4}
                  maxLength={10}
                  disabled={!verificationId || phoneVerified}
                  placeholder="Enter the code sent to the phone"
                />
              </Field>
            </div>
            {!phoneVerified && verificationId ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => void verifyPhone()}
                disabled={verifyingPhone || !verificationCode.trim()}
              >
                {verifyingPhone ? "Verifying..." : "Verify phone"}
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                onClick={() => void requestVerification()}
                disabled={
                  requestingVerification ||
                  phone.trim().length < 7 ||
                  phoneVerified
                }
              >
                {requestingVerification
                  ? "Sending..."
                  : verificationId
                    ? "Send new code"
                    : "Send verification code"}
              </Button>
            )}
          </div>
          {phoneVerified ? (
            <p role="status" className="mt-2 text-xs text-primary">
              Phone number verified.
            </p>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">
              A verification code is required before the reservation can be
              created.
            </p>
          )}
          {verificationError && (
            <p role="alert" className="mt-2 text-xs text-destructive">
              {verificationError}
            </p>
          )}
        </div>
        <div className="sm:col-span-2">
          <Field label="Special requests">
            <textarea
              name="specialRequests"
              rows={3}
              maxLength={1000}
              className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            />
            <FieldError message={fieldErrors.specialRequests} />
          </Field>
        </div>
        <div className="flex justify-end gap-2 border-t border-border pt-5 sm:col-span-2">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              submitting ||
              loadingPackages ||
              Boolean(packageError) ||
              !phoneVerified
            }
          >
            {submitting ? "Creating…" : "Create reservation"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
