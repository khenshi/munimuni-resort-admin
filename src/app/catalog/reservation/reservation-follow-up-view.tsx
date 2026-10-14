"use client";

import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  FileImage,
  RefreshCw,
  Upload,
} from "lucide-react";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { ApiRequestError } from "@/lib/api";
import {
  lookupRemainingBalancePaymentProofs,
  submitRemainingBalancePaymentProof,
} from "@/lib/public-payments/public-payment-submissions-api";
import type { PublicPaymentSubmission } from "@/lib/public-payments/types";
import {
  lookupPublicOccupants,
  lookupPublicReservation,
  replacePublicOccupants,
} from "@/lib/public-reservations/public-reservations-api";
import type {
  PublicReservation,
  PublicReservationOccupants,
} from "@/lib/public-reservations/types";
import type {
  OccupantCategory,
  ReservationOccupantInput,
} from "@/lib/guests/types";
import { Button, Card, Field, Input, Select } from "@/components/ui";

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

function dateRange(reservation: PublicReservation): string {
  return `${reservation.stay.startDate} – ${reservation.stay.endDate}`;
}

function requestError(error: unknown, fallback: string): string {
  if (!(error instanceof ApiRequestError)) return fallback;
  if (error.status === 404) return "No reservation matched that reference.";
  if (error.status === 429)
    return "Too many attempts. Please wait before trying again.";
  if (error.status === 503)
    return "The booking service is temporarily unavailable. Try again shortly.";
  if (error.status === 502)
    return "The booking service returned an invalid response. Try again shortly.";
  return error.message;
}

function proofError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The payment proof could not be confirmed. Keep the same proof and details, then try again.";
  if (error.status === 409)
    return "The balance changed or this retry identity was already used. Refresh the reservation before starting a new submission.";
  if (error.status === 413 || error.status === 415)
    return "Choose a supported image proof within the upload limit.";
  if (error.status === 429)
    return "Too many proof attempts. Please wait before trying again.";
  if (error.status === 503)
    return "The payment service is temporarily unavailable. Keep the same proof and try again shortly.";
  if (error.status === 502)
    return "Private proof storage is temporarily unavailable. Keep the same proof and try again.";
  return error.message;
}

function occupantUpdateError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The guest list could not be updated. Keep the same details and try again.";
  if (error.status === 400)
    return "Check the guest details and reservation contact email, then try again.";
  if (error.status === 404)
    return "The reservation was not found. Refresh the reference and try again.";
  if (error.status === 409)
    return "The guest list changed elsewhere. Refresh the reservation before trying again.";
  if (error.status === 429)
    return "Too many guest-list attempts. Please wait before trying again.";
  if (error.status === 503)
    return "The booking service is temporarily unavailable. Try again shortly.";
  if (error.status === 502)
    return "The booking service returned an invalid response. Try again shortly.";
  return error.message;
}

type ProofRetrySnapshot = {
  bookingReference: string;
  amount: string;
  email: string;
  externalReference: string;
  file: File;
};

type ProofMutationResult = {
  submission: PublicPaymentSubmission;
  version: number;
};

type OccupantDraft = {
  firstName: string;
  lastName: string;
  category: OccupantCategory;
  dateOfBirth: string;
  email: string;
  phone: string;
};

function occupantDraftFromRegistration(
  registration: PublicReservationOccupants,
): OccupantDraft[] {
  return registration.occupants.map((occupant) => ({
    firstName: occupant.firstName,
    lastName: occupant.lastName,
    category: occupant.category,
    dateOfBirth: occupant.dateOfBirth ?? "",
    email: occupant.email ?? "",
    phone: occupant.phone ?? "",
  }));
}

function emptyOccupantDraft(): OccupantDraft {
  return {
    firstName: "",
    lastName: "",
    category: "ADULT",
    dateOfBirth: "",
    email: "",
    phone: "",
  };
}

function occupantInputFromDraft(
  draft: OccupantDraft,
): ReservationOccupantInput {
  return {
    firstName: draft.firstName.trim(),
    lastName: draft.lastName.trim(),
    category: draft.category,
    dateOfBirth: draft.dateOfBirth || null,
    email: draft.email.trim() || null,
    phone: draft.phone.trim() || null,
  };
}

export function ReservationFollowUpView() {
  const [reference, setReference] = useState("");
  const [reservation, setReservation] = useState<PublicReservation | null>(
    null,
  );
  const [occupants, setOccupants] = useState<PublicReservationOccupants | null>(
    null,
  );
  const [occupantDraft, setOccupantDraft] = useState<OccupantDraft[]>([]);
  const [submissions, setSubmissions] = useState<PublicPaymentSubmission[]>([]);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [occupantError, setOccupantError] = useState<string | null>(null);
  const [occupantMutationError, setOccupantMutationError] = useState<
    string | null
  >(null);
  const [occupantNotice, setOccupantNotice] = useState<string | null>(null);
  const [occupantMutationLoading, setOccupantMutationLoading] = useState(false);
  const [proofHistoryError, setProofHistoryError] = useState<string | null>(
    null,
  );
  const [externalReference, setExternalReference] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [proofLoading, setProofLoading] = useState(false);
  const [proofErrorMessage, setProofErrorMessage] = useState<string | null>(
    null,
  );
  const [proofNotice, setProofNotice] = useState<string | null>(null);
  const retryKey = useRef<string | null>(null);
  const retrySnapshot = useRef<ProofRetrySnapshot | null>(null);
  const requestSequence = useRef(0);
  const activeReference = useRef<string | null>(null);
  const proofMutationVersion = useRef(0);
  const occupantMutationVersion = useRef(0);
  const proofMutationResults = useRef(new Map<string, ProofMutationResult>());

  function clearProofDraft() {
    setExternalReference("");
    setFile(null);
    setFileInputKey((current) => current + 1);
    retryKey.current = null;
    retrySnapshot.current = null;
  }

  async function lookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (occupantMutationLoading) return;
    const sequence = requestSequence.current + 1;
    requestSequence.current = sequence;
    occupantMutationVersion.current += 1;
    const normalizedReference = reference.trim().toUpperCase();
    const sameReference =
      reservation?.bookingReference === normalizedReference ||
      activeReference.current === normalizedReference;
    const preserveProofDraft = sameReference;
    activeReference.current = normalizedReference;
    setLookupLoading(true);
    setLookupError(null);
    setOccupantError(null);
    setOccupantMutationError(null);
    setOccupantNotice(null);
    setOccupantMutationLoading(false);
    setProofHistoryError(null);
    if (!sameReference) {
      setReservation(null);
      setOccupants(null);
      setOccupantDraft([]);
      setSubmissions([]);
      proofMutationResults.current.clear();
    } else {
      setOccupants(null);
    }
    setProofErrorMessage(null);
    setProofNotice(null);
    if (!preserveProofDraft) clearProofDraft();
    try {
      const nextReservation =
        await lookupPublicReservation(normalizedReference);
      if (requestSequence.current !== sequence) return;
      setReservation(nextReservation);
      const historyVersion = proofMutationVersion.current;
      const [occupantResult, proofResult] = await Promise.allSettled([
        lookupPublicOccupants(nextReservation.bookingReference),
        lookupRemainingBalancePaymentProofs(nextReservation.bookingReference),
      ]);
      if (requestSequence.current !== sequence) return;
      if (occupantResult.status === "fulfilled")
        setOccupants(occupantResult.value);
      else
        setOccupantError(
          requestError(
            occupantResult.reason,
            "The guest list could not be loaded.",
          ),
        );
      if (occupantResult.status === "fulfilled")
        setOccupantDraft(occupantDraftFromRegistration(occupantResult.value));
      if (proofResult.status === "fulfilled") {
        if (proofMutationVersion.current === historyVersion) {
          for (const [id, result] of proofMutationResults.current) {
            if (result.version <= historyVersion)
              proofMutationResults.current.delete(id);
          }
          setSubmissions(proofResult.value.submissions);
        } else {
          const mutationResults: PublicPaymentSubmission[] = [];
          for (const [id, result] of proofMutationResults.current) {
            if (result.version > historyVersion) {
              mutationResults.push(result.submission);
            } else {
              proofMutationResults.current.delete(id);
            }
          }
          const mutationIds = new Set(
            mutationResults.map((submission) => submission.id),
          );
          setSubmissions([
            ...mutationResults,
            ...proofResult.value.submissions.filter(
              (submission) => !mutationIds.has(submission.id),
            ),
          ]);
        }
      } else
        setProofHistoryError(
          requestError(
            proofResult.reason,
            "Payment proof history could not be loaded.",
          ),
        );
    } catch (error: unknown) {
      if (requestSequence.current !== sequence) return;
      setLookupError(
        requestError(error, "The reservation could not be loaded."),
      );
    } finally {
      if (requestSequence.current === sequence) setLookupLoading(false);
    }
  }

  function updateOccupantDraft<K extends keyof OccupantDraft>(
    index: number,
    key: K,
    value: OccupantDraft[K],
  ) {
    setOccupantDraft((current) =>
      current.map((occupant, occupantIndex) =>
        occupantIndex === index ? { ...occupant, [key]: value } : occupant,
      ),
    );
    setOccupantMutationError(null);
    setOccupantNotice(null);
  }

  function addOccupantDraft() {
    if (!occupants || occupantDraft.length >= occupants.expectedCount) return;
    setOccupantDraft((current) => [...current, emptyOccupantDraft()]);
    setOccupantMutationError(null);
    setOccupantNotice(null);
  }

  function removeOccupantDraft(index: number) {
    setOccupantDraft((current) =>
      current.filter((_, occupantIndex) => occupantIndex !== index),
    );
    setOccupantMutationError(null);
    setOccupantNotice(null);
  }

  async function submitOccupants(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reservation || !occupants) return;
    if (!reservation.contact.email) {
      setOccupantMutationError(
        "This reservation has no contact email on file. Contact the resort to update the guest list.",
      );
      return;
    }
    if (!occupantDraft.length) {
      setOccupantMutationError(
        "Add at least one guest before saving the list.",
      );
      return;
    }
    const mutationReference = reservation.bookingReference;
    const mutationVersion = occupantMutationVersion.current + 1;
    occupantMutationVersion.current = mutationVersion;
    setOccupantMutationLoading(true);
    setOccupantMutationError(null);
    setOccupantNotice(null);
    try {
      const nextOccupants = await replacePublicOccupants({
        bookingReference: mutationReference,
        email: reservation.contact.email,
        occupants: occupantDraft.map(occupantInputFromDraft),
      });
      if (
        activeReference.current !== mutationReference ||
        occupantMutationVersion.current !== mutationVersion
      )
        return;
      setOccupants(nextOccupants);
      setOccupantDraft(occupantDraftFromRegistration(nextOccupants));
      setOccupantNotice("The guest list was updated from the booking service.");
    } catch (error: unknown) {
      if (
        activeReference.current !== mutationReference ||
        occupantMutationVersion.current !== mutationVersion
      )
        return;
      setOccupantMutationError(occupantUpdateError(error));
    } finally {
      if (
        activeReference.current === mutationReference &&
        occupantMutationVersion.current === mutationVersion
      )
        setOccupantMutationLoading(false);
    }
  }

  function handleExternalReference(value: string) {
    setExternalReference(value);
    if (retrySnapshot.current?.externalReference !== value) {
      retryKey.current = null;
      retrySnapshot.current = null;
    }
    setProofErrorMessage(null);
    setProofNotice(null);
  }

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.target.files?.[0] ?? null;
    setFile(nextFile);
    if (retrySnapshot.current?.file !== nextFile) {
      retryKey.current = null;
      retrySnapshot.current = null;
    }
    setProofErrorMessage(null);
    setProofNotice(null);
  }

  function getRetryKey(input: ProofRetrySnapshot): string {
    const snapshot = retrySnapshot.current;
    if (
      !retryKey.current ||
      !snapshot ||
      snapshot.bookingReference !== input.bookingReference ||
      snapshot.amount !== input.amount ||
      snapshot.email !== input.email ||
      snapshot.externalReference !== input.externalReference ||
      snapshot.file !== input.file
    ) {
      retryKey.current = globalThis.crypto.randomUUID();
      retrySnapshot.current = input;
    }
    return retryKey.current;
  }

  async function submitProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!reservation) return;
    if (!reservation.contact.email) {
      setProofErrorMessage(
        "This reservation has no contact email on file. Contact the resort to arrange payment proof submission.",
      );
      return;
    }
    if (!file) {
      setProofErrorMessage("Choose the private payment proof image first.");
      return;
    }
    const submissionReference = reservation.bookingReference;
    const submissionAmount = reservation.paymentSummary.balanceDue;
    const submissionEmail = reservation.contact.email;
    const submissionFile = file;
    const submissionExternalReference = externalReference;
    const idempotencyKey = getRetryKey({
      bookingReference: submissionReference,
      amount: submissionAmount,
      email: submissionEmail,
      externalReference: submissionExternalReference,
      file: submissionFile,
    });
    setProofLoading(true);
    setProofErrorMessage(null);
    setProofNotice(null);
    try {
      const submission = await submitRemainingBalancePaymentProof({
        bookingReference: submissionReference,
        email: submissionEmail,
        amount: submissionAmount,
        externalReference: submissionExternalReference,
        idempotencyKey,
        file: submissionFile,
      });
      if (activeReference.current !== submissionReference) return;
      proofMutationResults.current.set(submission.id, {
        submission,
        version: proofMutationVersion.current + 1,
      });
      setSubmissions((current) => [
        submission,
        ...current.filter((item) => item.id !== submission.id),
      ]);
      setProofHistoryError(null);
      setProofNotice("Your proof was submitted for staff review.");
      clearProofDraft();
    } catch (error: unknown) {
      if (activeReference.current !== submissionReference) return;
      setProofErrorMessage(proofError(error));
    } finally {
      proofMutationVersion.current += 1;
      setProofLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-300 px-4 py-10 sm:px-6">
      <Link
        href="/catalog"
        className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Back to catalog
      </Link>
      <header className="mt-6 max-w-3xl">
        <p className="font-accent text-xs font-semibold tracking-[0.18em] text-primary uppercase">
          Customer booking
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em]">
          Manage an existing reservation
        </h1>
        <p className="mt-3 text-sm leading-6 text-foreground-muted">
          Use your booking reference to review the current reservation, guest
          list, payment proof history, and any remaining balance.
        </p>
      </header>

      <Card className="mt-6">
        <form className="grid gap-4 sm:grid-cols-[1fr_auto]" onSubmit={lookup}>
          <Field label="Booking reference" required>
            <Input
              value={reference}
              placeholder="MUNI-…"
              required
              disabled={lookupLoading || occupantMutationLoading}
              onChange={(event) => setReference(event.target.value)}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Keep this reference private. It grants access to this booking’s
              public details.
            </p>
          </Field>
          <div className="flex items-end">
            <Button
              type="submit"
              loading={lookupLoading}
              disabled={occupantMutationLoading}
            >
              <RefreshCw aria-hidden="true" size={15} />
              {reservation ? "Refresh reservation" : "Look up reservation"}
            </Button>
          </div>
        </form>
        {lookupError && (
          <Notice tone="danger" className="mt-5">
            {lookupError}
          </Notice>
        )}
      </Card>

      {reservation && (
        <div className="mt-5 grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-5">
            <ReservationSummary reservation={reservation} />
            <GuestListCard
              occupants={occupants}
              error={occupantError}
              loading={lookupLoading}
            />
            {occupants && (
              <OccupantEditorCard
                reservation={reservation}
                occupants={occupants}
                draft={occupantDraft}
                loading={occupantMutationLoading}
                error={occupantMutationError}
                notice={occupantNotice}
                onDraftChange={updateOccupantDraft}
                onAdd={addOccupantDraft}
                onRemove={removeOccupantDraft}
                onSubmit={submitOccupants}
              />
            )}
          </div>
          <div className="space-y-5">
            <PaymentProofCard
              reservation={reservation}
              externalReference={externalReference}
              file={file}
              fileInputKey={fileInputKey}
              loading={proofLoading}
              error={proofErrorMessage}
              notice={proofNotice}
              onExternalReferenceChange={handleExternalReference}
              onFileChange={handleFile}
              onSubmit={submitProof}
            />
            <ProofHistoryCard
              submissions={submissions}
              error={proofHistoryError}
            />
          </div>
        </div>
      )}
    </main>
  );
}

function ReservationSummary({
  reservation,
}: {
  reservation: PublicReservation;
}) {
  return (
    <Card title="Reservation overview">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.12em] text-primary uppercase">
            {reservation.bookingReference}
          </p>
          <h2 className="mt-1 text-xl font-bold">{reservation.package.name}</h2>
          <p className="mt-1 text-sm text-foreground-muted">
            {dateRange(reservation)} · {reservation.stay.guestCount} guest
            {reservation.stay.guestCount === 1 ? "" : "s"}
          </p>
        </div>
        <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
          {reservation.status.replaceAll("_", " ")}
        </span>
      </div>
      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
        <Detail
          label="Contact"
          value={`${reservation.contact.firstName} ${reservation.contact.lastName}`}
        />
        <Detail
          label="Contact email"
          value={reservation.contact.email ?? "No email recorded"}
        />
        <Detail
          label="Total booking amount"
          value={money(reservation.pricing.totalAmount)}
        />
        <Detail
          label="Paid so far"
          value={money(reservation.paymentSummary.netPaidAmount)}
        />
        <Detail
          label="Current balance due"
          value={money(reservation.paymentSummary.balanceDue)}
        />
        <Detail
          label="Payment state"
          value={reservation.paymentSummary.state.replaceAll("_", " ")}
        />
      </dl>
      <p className="mt-5 border-t border-border-soft pt-4 text-xs text-muted-foreground">
        Reservation details and payment amounts are refreshed from the booking
        service each time you look up this reference.
      </p>
    </Card>
  );
}

function GuestListCard({
  occupants,
  error,
  loading,
}: {
  occupants: PublicReservationOccupants | null;
  error: string | null;
  loading: boolean;
}) {
  return (
    <Card title="Guest list">
      {loading && !occupants ? (
        <p className="text-sm text-muted-foreground">Loading guest list…</p>
      ) : error ? (
        <Notice tone="danger">{error}</Notice>
      ) : occupants?.occupants.length ? (
        <div className="space-y-3">
          <p className="text-sm text-foreground-muted">
            {occupants.registeredCount} of {occupants.expectedCount} guests
            registered.
          </p>
          <ul className="divide-y divide-border-soft rounded-lg border border-border-soft">
            {occupants.occupants.map((occupant) => (
              <li
                key={occupant.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm"
              >
                <span className="font-medium">
                  {occupant.firstName} {occupant.lastName}
                </span>
                <span className="text-xs text-muted-foreground">
                  {occupant.category === "MINOR" ? "Minor" : "Adult"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No guests registered yet.
        </p>
      )}
    </Card>
  );
}

function OccupantEditorCard({
  reservation,
  occupants,
  draft,
  loading,
  error,
  notice,
  onDraftChange,
  onAdd,
  onRemove,
  onSubmit,
}: {
  reservation: PublicReservation;
  occupants: PublicReservationOccupants;
  draft: OccupantDraft[];
  loading: boolean;
  error: string | null;
  notice: string | null;
  onDraftChange: <K extends keyof OccupantDraft>(
    index: number,
    key: K,
    value: OccupantDraft[K],
  ) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const hasEmail = Boolean(reservation.contact.email);
  const canAdd = draft.length < occupants.expectedCount;
  return (
    <Card title="Update guest list">
      <p className="text-sm leading-6 text-foreground-muted">
        Replace the registered guest details for this reservation. The booking
        contact email is used to authorize the update and is not changed here.
      </p>
      <p className="mt-2 text-xs text-muted-foreground">
        {draft.length} of {occupants.expectedCount} expected guests currently
        listed.
      </p>
      {!hasEmail ? (
        <Notice className="mt-4" tone="neutral">
          Guest-list updates are unavailable because this reservation has no
          contact email on file. Contact the resort for assistance.
        </Notice>
      ) : (
        <form className="mt-4 space-y-4" onSubmit={onSubmit}>
          {draft.map((occupant, index) => (
            <fieldset
              key={index}
              className="space-y-3 rounded-lg border border-border-soft p-3.5"
            >
              <legend className="flex items-center justify-between gap-3 text-sm font-semibold">
                <span>Guest {index + 1}</span>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  disabled={loading}
                  onClick={() => onRemove(index)}
                >
                  Remove
                </Button>
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="First name" required>
                  <Input
                    value={occupant.firstName}
                    required
                    disabled={loading}
                    onChange={(event) =>
                      onDraftChange(index, "firstName", event.target.value)
                    }
                  />
                </Field>
                <Field label="Last name" required>
                  <Input
                    value={occupant.lastName}
                    required
                    disabled={loading}
                    onChange={(event) =>
                      onDraftChange(index, "lastName", event.target.value)
                    }
                  />
                </Field>
                <Field label="Guest category" required>
                  <Select
                    value={occupant.category}
                    required
                    disabled={loading}
                    onChange={(event) =>
                      onDraftChange(
                        index,
                        "category",
                        event.target.value as OccupantCategory,
                      )
                    }
                  >
                    <option value="ADULT">Adult</option>
                    <option value="MINOR">Minor</option>
                  </Select>
                </Field>
                <Field label="Date of birth">
                  <Input
                    type="date"
                    value={occupant.dateOfBirth}
                    disabled={loading}
                    onChange={(event) =>
                      onDraftChange(index, "dateOfBirth", event.target.value)
                    }
                  />
                </Field>
                <Field label="Guest email">
                  <Input
                    type="email"
                    value={occupant.email}
                    disabled={loading}
                    onChange={(event) =>
                      onDraftChange(index, "email", event.target.value)
                    }
                  />
                </Field>
                <Field label="Guest phone">
                  <Input
                    value={occupant.phone}
                    disabled={loading}
                    onChange={(event) =>
                      onDraftChange(index, "phone", event.target.value)
                    }
                  />
                </Field>
              </div>
            </fieldset>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              disabled={!canAdd || loading}
              onClick={onAdd}
            >
              Add guest
            </Button>
            <Button type="submit" loading={loading} disabled={!draft.length}>
              Save guest list
            </Button>
          </div>
          {error && <Notice tone="danger">{error}</Notice>}
          {notice && <Notice tone="success">{notice}</Notice>}
        </form>
      )}
    </Card>
  );
}

function PaymentProofCard({
  reservation,
  externalReference,
  file,
  fileInputKey,
  loading,
  error,
  notice,
  onExternalReferenceChange,
  onFileChange,
  onSubmit,
}: {
  reservation: PublicReservation;
  externalReference: string;
  file: File | null;
  fileInputKey: number;
  loading: boolean;
  error: string | null;
  notice: string | null;
  onExternalReferenceChange: (value: string) => void;
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const hasBalance = reservation.paymentSummary.balanceDue !== "0.00";
  return (
    <Card title="Remaining balance proof">
      <div className="rounded-lg border border-primary/20 bg-primary-soft px-3.5 py-3">
        <p className="text-xs font-semibold text-primary">
          Current balance due
        </p>
        <p className="mt-1 text-2xl font-bold tracking-[-0.03em]">
          {money(reservation.paymentSummary.balanceDue)}
        </p>
        <p className="mt-1 text-xs text-foreground-muted">
          This amount comes from the latest reservation lookup. It is not
          calculated in the browser.
        </p>
      </div>
      {!hasBalance ? (
        <Notice className="mt-4" tone="success">
          This reservation has no remaining balance shown by the booking
          service.
        </Notice>
      ) : !reservation.contact.email ? (
        <Notice className="mt-4" tone="neutral">
          Payment proof upload is unavailable because this reservation has no
          contact email on file. Contact the resort for assistance.
        </Notice>
      ) : (
        <form className="mt-4 space-y-4" onSubmit={onSubmit}>
          <Field label="Amount to submit" required>
            <Input value={reservation.paymentSummary.balanceDue} readOnly />
            <p className="mt-1 text-xs text-muted-foreground">
              Refresh the reservation before starting a new payment if the
              amount may have changed.
            </p>
          </Field>
          <Field label="Payment reference" required>
            <Input
              value={externalReference}
              maxLength={150}
              required
              disabled={loading}
              placeholder="Transaction or receipt reference"
              onChange={(event) =>
                onExternalReferenceChange(event.target.value)
              }
            />
          </Field>
          <Field label="Private payment proof" required>
            <Input
              key={fileInputKey}
              type="file"
              accept="image/*"
              required
              disabled={loading}
              onChange={onFileChange}
            />
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <FileImage aria-hidden="true" size={13} />
              {file ? file.name : "Choose an image of the payment proof."}
            </p>
          </Field>
          {error && <Notice tone="danger">{error}</Notice>}
          {notice && (
            <Notice tone="success">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 aria-hidden="true" size={15} />
                {notice}
              </span>
            </Notice>
          )}
          <Button
            type="submit"
            loading={loading}
            className="w-full justify-center"
          >
            <Upload aria-hidden="true" size={15} />
            Submit proof for review
          </Button>
          <p className="text-xs leading-5 text-muted-foreground">
            The proof stays private and is sent for staff review. Submission is
            not payment verification or confirmation of a booking change.
          </p>
        </form>
      )}
    </Card>
  );
}

function ProofHistoryCard({
  submissions,
  error,
}: {
  submissions: PublicPaymentSubmission[];
  error: string | null;
}) {
  return (
    <Card title="Payment proof history">
      {error && <Notice tone="danger">{error}</Notice>}
      {submissions.length ? (
        <ul className={error ? "mt-3 space-y-3" : "space-y-3"}>
          {submissions.map((submission) => (
            <li
              key={submission.id}
              className="rounded-lg border border-border-soft px-3.5 py-3 text-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{money(submission.amount)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {submission.externalReference ?? "No reference"} ·{" "}
                    {dateTime(submission.submittedAt)}
                  </p>
                </div>
                <span className="rounded-full bg-background px-2.5 py-1 text-xs font-semibold">
                  {submission.status.replaceAll("_", " ")}
                </span>
              </div>
              {submission.rejectionReason && (
                <p className="mt-2 text-xs text-destructive">
                  {submission.rejectionReason}
                </p>
              )}
              <a
                href={submission.proof.url}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                View private proof until {dateTime(submission.proof.expiresAt)}
              </a>
            </li>
          ))}
        </ul>
      ) : !error ? (
        <p className="text-sm text-muted-foreground">
          No payment proof submissions found for this reservation.
        </p>
      ) : null}
    </Card>
  );
}

function Notice({
  children,
  tone = "neutral",
  className = "",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "danger" | "success";
  className?: string;
}) {
  const toneClass =
    tone === "danger"
      ? "bg-destructive-soft text-destructive"
      : tone === "success"
        ? "bg-success-soft text-success"
        : "bg-background text-foreground-muted";
  return (
    <p
      className={`rounded-lg px-3.5 py-3 text-sm leading-5 ${toneClass} ${className}`}
      role={tone === "danger" ? "alert" : "status"}
      aria-live={tone === "danger" ? "assertive" : "polite"}
    >
      {children}
    </p>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words font-medium">{value}</dd>
    </div>
  );
}
