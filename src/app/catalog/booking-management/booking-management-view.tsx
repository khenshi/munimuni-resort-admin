"use client";

import { voucherConflictMessage } from "@/lib/vouchers/conflicts";
import { VoucherPricingEvidence } from "@/components/booking/voucher-pricing-evidence";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  LockKeyhole,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { ApiRequestError } from "@/lib/api";
import {
  getBookingFeePolicy,
  listGuestBookingChanges,
  previewGuestBookingChange,
  requestBookingManagementOtp,
  submitGuestBookingChange,
  verifyBookingManagementOtp,
  withdrawGuestBookingChange,
} from "@/lib/booking-management/booking-management-api";
import { PricingBreakdownList } from "@/components/booking/pricing-breakdown";
import type {
  BookingFeePolicy,
  BookingManagementPreview,
  BookingManagementProposal,
  GuestBookingChangeList,
} from "@/lib/booking-management/types";
import type { BookingChangePreviewInput } from "@/lib/booking-changes/types";
import { lookupPublicReservation } from "@/lib/public-reservations/public-reservations-api";
import type { PublicReservation } from "@/lib/public-reservations/types";
import { Button, Card, Field, Input } from "@/components/ui";

type Step = "identity" | "otp" | "management";
type ChangeKind = "AMENDMENT" | "CANCELLATION";

type AmendmentDraft = {
  startDate: string;
  endDate: string;
  guestCount: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  specialRequests: string;
  voucherCode: string;
};

type SubmitRetrySnapshot = {
  previewToken: string;
  idempotencyKey: string;
};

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

function requestError(error: unknown, fallback: string): string {
  const conflict = voucherConflictMessage(error);
  if (conflict) return conflict;
  if (!(error instanceof ApiRequestError)) return fallback;
  if (error.status === 400)
    return "Check the booking details and one-time code, then try again.";
  if (error.status === 401)
    return "This booking-management access has expired or was revoked. Request a new code.";
  if (error.status === 403)
    return "This booking-management action is not available for this reservation.";
  if (error.status === 404)
    return "The reservation or request is no longer available.";
  if (error.status === 409)
    return "The booking changed or another request is open. Refresh the reservation and create a new preview.";
  if (error.status === 429)
    return "Too many attempts. Please wait before trying again.";
  if (error.status === 503)
    return "Booking management is temporarily unavailable. Try again shortly.";
  return error.message;
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiRequestError && error.status === 401;
}

function draftFromReservation(reservation: PublicReservation): AmendmentDraft {
  return {
    startDate: reservation.stay.startDate,
    endDate: reservation.stay.endDate,
    guestCount: String(reservation.stay.guestCount),
    firstName: reservation.contact.firstName,
    lastName: reservation.contact.lastName,
    email: reservation.contact.email ?? "",
    phone: reservation.contact.phone,
    specialRequests: reservation.specialRequests ?? "",
    voucherCode: reservation.pricing.voucher?.code ?? "",
  };
}

export function BookingManagementView() {
  const [step, setStep] = useState<Step>("identity");
  const [bookingReference, setBookingReference] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [resendSeconds, setResendSeconds] = useState(0);
  const [managementToken, setManagementToken] = useState<string | null>(null);
  const [tokenExpiresAt, setTokenExpiresAt] = useState<string | null>(null);
  const [feePolicy, setFeePolicy] = useState<BookingFeePolicy | null>(null);
  const [reservation, setReservation] = useState<PublicReservation | null>(
    null,
  );
  const [draft, setDraft] = useState<AmendmentDraft | null>(null);
  const [history, setHistory] = useState<GuestBookingChangeList | null>(null);
  const [kind, setKind] = useState<ChangeKind>("AMENDMENT");
  const [preview, setPreview] = useState<BookingManagementPreview | null>(null);
  const [reason, setReason] = useState("");
  const [acknowledgeFees, setAcknowledgeFees] = useState(false);
  const [identityLoading, setIdentityLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitLoading, setSubmitLoading] = useState(false);
  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [identityError, setIdentityError] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [managementError, setManagementError] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [requestNotice, setRequestNotice] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [requestIdempotencyKey, setRequestIdempotencyKey] = useState<
    string | null
  >(null);
  const sessionVersion = useRef(0);
  const previewIntentVersion = useRef(0);
  const submitRetrySnapshot = useRef<SubmitRetrySnapshot | null>(null);

  const expireManagement = useCallback((message: string) => {
    sessionVersion.current += 1;
    previewIntentVersion.current += 1;
    setManagementToken(null);
    setTokenExpiresAt(null);
    setFeePolicy(null);
    setReservation(null);
    setDraft(null);
    setHistory(null);
    setPreview(null);
    clearSubmitRetrySnapshot();
    setAcknowledgeFees(false);
    setReason("");
    setRequestIdempotencyKey(null);
    setPreviewError(null);
    setIdentityLoading(false);
    setVerifyLoading(false);
    setResendSeconds(0);
    setSessionLoading(false);
    setPreviewLoading(false);
    setSubmitLoading(false);
    setWithdrawingId(null);
    setStep("identity");
    setIdentityError(message);
    setManagementError(message);
  }, []);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(
      () => setResendSeconds((current) => current - 1),
      1000,
    );
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  useEffect(() => {
    if (step !== "management" || !tokenExpiresAt) return;
    const remaining = Date.parse(tokenExpiresAt) - Date.now();
    const timer = window.setTimeout(
      () => {
        expireManagement(
          "This booking-management access has expired. Request a new code to continue.",
        );
      },
      Math.max(0, remaining),
    );
    return () => window.clearTimeout(timer);
  }, [expireManagement, step, tokenExpiresAt]);

  useEffect(() => {
    if (!preview) return;
    const retrySnapshot = submitRetrySnapshot.current;
    if (
      submitLoading ||
      (retrySnapshot !== null &&
        retrySnapshot.previewToken === preview.previewToken &&
        retrySnapshot.idempotencyKey === requestIdempotencyKey)
    )
      return;
    const remaining = Date.parse(preview.expiresAt) - Date.now();
    const timer = window.setTimeout(
      () => {
        previewIntentVersion.current += 1;
        setPreview(null);
        setAcknowledgeFees(false);
        setRequestIdempotencyKey(null);
        setPreviewError(
          "This preview expired. Create a fresh preview before submitting.",
        );
      },
      Math.max(0, remaining),
    );
    return () => window.clearTimeout(timer);
  }, [preview, requestIdempotencyKey, submitLoading]);

  function normalizedIdentity() {
    return {
      bookingReference: bookingReference.trim().toUpperCase(),
      email: email.trim().toLowerCase(),
    };
  }

  function clearSubmitRetrySnapshot() {
    submitRetrySnapshot.current = null;
  }

  async function requestOtp(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    const version = sessionVersion.current;
    setIdentityLoading(true);
    setIdentityError(null);
    setOtpError(null);
    try {
      const response = await requestBookingManagementOtp(normalizedIdentity());
      if (version !== sessionVersion.current) return;
      setStep("otp");
      setOtp("");
      setResendSeconds(60);
      setOtpError(null);
      setManagementError(null);
      setRequestNotice(response.message);
    } catch (error: unknown) {
      if (version !== sessionVersion.current) return;
      const message = requestError(
        error,
        "The access code could not be requested.",
      );
      if (step === "otp") setOtpError(message);
      else setIdentityError(message);
    } finally {
      if (version === sessionVersion.current) setIdentityLoading(false);
    }
  }

  async function loadManagementSession(token: string) {
    const version = sessionVersion.current;
    setSessionLoading(true);
    setManagementError(null);
    setHistoryError(null);
    const identity = normalizedIdentity();
    const results = await Promise.allSettled([
      getBookingFeePolicy(token),
      lookupPublicReservation(identity.bookingReference),
      listGuestBookingChanges(token, { page: 1, limit: 20 }),
    ]);
    if (version !== sessionVersion.current) return;
    if (
      results.some(
        (result) =>
          result.status === "rejected" && isUnauthorized(result.reason),
      )
    ) {
      expireManagement(
        "This booking-management access has expired. Request a new code to continue.",
      );
      setSessionLoading(false);
      return;
    }
    const [policyResult, reservationResult, historyResult] = results;
    if (policyResult.status === "fulfilled") setFeePolicy(policyResult.value);
    else
      setManagementError(
        requestError(
          policyResult.reason,
          "The booking fee policy could not be loaded.",
        ),
      );
    if (reservationResult.status === "fulfilled") {
      setReservation(reservationResult.value);
      setDraft(draftFromReservation(reservationResult.value));
    } else
      setManagementError(
        requestError(
          reservationResult.reason,
          "The reservation details could not be loaded.",
        ),
      );
    if (historyResult.status === "fulfilled") setHistory(historyResult.value);
    else
      setHistoryError(
        requestError(
          historyResult.reason,
          "Request history could not be loaded.",
        ),
      );
    setSessionLoading(false);
  }

  async function verifyOtp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{6}$/.test(otp)) {
      setOtpError("Enter the six-digit code from the email.");
      return;
    }
    setVerifyLoading(true);
    setOtpError(null);
    const version = sessionVersion.current;
    try {
      const response = await verifyBookingManagementOtp({
        ...normalizedIdentity(),
        otp,
      });
      if (version !== sessionVersion.current) return;
      setManagementToken(response.managementToken);
      setTokenExpiresAt(response.expiresAt);
      setRequestNotice(null);
      setStep("management");
      await loadManagementSession(response.managementToken);
    } catch (error: unknown) {
      if (version !== sessionVersion.current) return;
      setOtpError(requestError(error, "The code could not be verified."));
    } finally {
      if (version === sessionVersion.current) setVerifyLoading(false);
    }
  }

  function updateDraft<K extends keyof AmendmentDraft>(
    key: K,
    value: AmendmentDraft[K],
  ) {
    previewIntentVersion.current += 1;
    setDraft((current) => (current ? { ...current, [key]: value } : current));
    setPreview(null);
    clearSubmitRetrySnapshot();
    setAcknowledgeFees(false);
    setRequestIdempotencyKey(null);
    setPreviewError(null);
  }

  function selectKind(nextKind: ChangeKind) {
    previewIntentVersion.current += 1;
    setKind(nextKind);
    setPreview(null);
    clearSubmitRetrySnapshot();
    setAcknowledgeFees(false);
    setRequestIdempotencyKey(null);
    setPreviewError(null);
    setRequestNotice(null);
  }

  function buildPreviewInput(): BookingChangePreviewInput | null {
    if (!reservation || !draft) return null;
    if (kind === "CANCELLATION") return { kind };
    return {
      kind,
      details: {
        packageId: reservation.package.id,
        startDate: draft.startDate,
        endDate: draft.endDate || undefined,
        guestCount: Number(draft.guestCount),
        firstName: draft.firstName,
        lastName: draft.lastName,
        email: draft.email.trim() || null,
        phone: draft.phone,
        specialRequests: draft.specialRequests.trim() || null,
        voucherCode: draft.voucherCode.trim().toUpperCase() || null,
        selectedExtras: reservation.extras.map(({ id, quantity }) => ({
          extraId: id,
          quantity,
        })),
      },
    };
  }

  async function refreshReservation(version: number) {
    try {
      const nextReservation = await lookupPublicReservation(
        normalizedIdentity().bookingReference,
      );
      if (version !== sessionVersion.current) return;
      setReservation(nextReservation);
      setDraft(draftFromReservation(nextReservation));
    } catch (error: unknown) {
      if (version === sessionVersion.current)
        setManagementError(
          requestError(
            error,
            "The reservation could not be refreshed after the booking changed.",
          ),
        );
    }
  }

  async function previewChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!managementToken) return;
    const input = buildPreviewInput();
    if (!input) return;
    const intentVersion = previewIntentVersion.current;
    setPreviewLoading(true);
    setPreviewError(null);
    setPreview(null);
    clearSubmitRetrySnapshot();
    setAcknowledgeFees(false);
    setRequestIdempotencyKey(null);
    setRequestNotice(null);
    const version = sessionVersion.current;
    if (tokenExpiresAt && Date.parse(tokenExpiresAt) <= Date.now()) {
      expireManagement(
        "This booking-management access has expired. Request a new code to continue.",
      );
      return;
    }
    try {
      const nextPreview = await previewGuestBookingChange(
        managementToken,
        input,
      );
      if (
        version !== sessionVersion.current ||
        intentVersion !== previewIntentVersion.current
      )
        return;
      setPreview(nextPreview);
    } catch (error: unknown) {
      if (
        version !== sessionVersion.current ||
        intentVersion !== previewIntentVersion.current
      )
        return;
      if (isUnauthorized(error)) {
        expireManagement(
          "This booking-management access has expired. Request a new code to continue.",
        );
      } else {
        setPreviewError(
          requestError(error, "A fresh booking preview could not be created."),
        );
        if (error instanceof ApiRequestError && error.status === 409) {
          setPreview(null);
          clearSubmitRetrySnapshot();
          setAcknowledgeFees(false);
          setRequestIdempotencyKey(null);
          await refreshReservation(version);
        }
      }
    } finally {
      if (
        version === sessionVersion.current &&
        intentVersion === previewIntentVersion.current
      )
        setPreviewLoading(false);
    }
  }

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!managementToken || !preview || !acknowledgeFees || !reason.trim())
      return;
    const existingRetry = submitRetrySnapshot.current;
    const idempotencyKey =
      requestIdempotencyKey ?? globalThis.crypto.randomUUID();
    const canRetrySubmittedRequest =
      existingRetry?.previewToken === preview.previewToken &&
      existingRetry.idempotencyKey === idempotencyKey;
    if (tokenExpiresAt && Date.parse(tokenExpiresAt) <= Date.now()) {
      expireManagement(
        "This booking-management access has expired. Request a new code to continue.",
      );
      return;
    }
    if (
      Date.parse(preview.expiresAt) <= Date.now() &&
      !canRetrySubmittedRequest
    ) {
      previewIntentVersion.current += 1;
      setPreview(null);
      setAcknowledgeFees(false);
      setRequestIdempotencyKey(null);
      clearSubmitRetrySnapshot();
      setPreviewError(
        "This preview expired. Create a fresh preview before submitting.",
      );
      return;
    }
    setRequestIdempotencyKey(idempotencyKey);
    submitRetrySnapshot.current = {
      previewToken: preview.previewToken,
      idempotencyKey,
    };
    setSubmitLoading(true);
    setPreviewError(null);
    setRequestNotice(null);
    const version = sessionVersion.current;
    try {
      const request = await submitGuestBookingChange(managementToken, {
        previewToken: preview.previewToken,
        acknowledgeFees: true,
        reason: reason.trim(),
        idempotencyKey,
      });
      if (version !== sessionVersion.current) return;
      setHistory((current) =>
        current
          ? {
              ...current,
              data: [
                request,
                ...current.data.filter((item) => item.id !== request.id),
              ],
              total:
                current.total +
                (current.data.some((item) => item.id === request.id) ? 0 : 1),
            }
          : { data: [request], page: 1, limit: 20, total: 1 },
      );
      setPreview(null);
      clearSubmitRetrySnapshot();
      setAcknowledgeFees(false);
      setReason("");
      setRequestIdempotencyKey(null);
      setRequestNotice(
        "Your request was submitted for staff review. No fee is charged until approval.",
      );
    } catch (error: unknown) {
      if (version !== sessionVersion.current) return;
      if (isUnauthorized(error)) {
        expireManagement(
          "This booking-management access has expired. Request a new code to continue.",
        );
      } else {
        setPreviewError(
          requestError(error, "The booking request could not be submitted."),
        );
        if (error instanceof ApiRequestError && error.status === 409) {
          previewIntentVersion.current += 1;
          setPreview(null);
          setAcknowledgeFees(false);
          setRequestIdempotencyKey(null);
          clearSubmitRetrySnapshot();
          await refreshReservation(version);
        }
      }
    } finally {
      if (version === sessionVersion.current) setSubmitLoading(false);
    }
  }

  async function withdrawRequest(id: string) {
    if (!managementToken) return;
    if (tokenExpiresAt && Date.parse(tokenExpiresAt) <= Date.now()) {
      expireManagement(
        "This booking-management access has expired. Request a new code to continue.",
      );
      return;
    }
    const version = sessionVersion.current;
    setWithdrawingId(id);
    setHistoryError(null);
    try {
      const request = await withdrawGuestBookingChange(managementToken, id);
      if (version !== sessionVersion.current) return;
      setHistory((current) =>
        current
          ? {
              ...current,
              data: current.data.map((item) =>
                item.id === request.id ? request : item,
              ),
            }
          : current,
      );
      setRequestNotice("The pending request was withdrawn.");
    } catch (error: unknown) {
      if (version !== sessionVersion.current) return;
      if (isUnauthorized(error)) {
        expireManagement(
          "This booking-management access has expired. Request a new code to continue.",
        );
      } else {
        setHistoryError(
          requestError(error, "The request could not be withdrawn."),
        );
      }
    } finally {
      if (version === sessionVersion.current) setWithdrawingId(null);
    }
  }

  function startOver() {
    sessionVersion.current += 1;
    previewIntentVersion.current += 1;
    setManagementToken(null);
    setTokenExpiresAt(null);
    setFeePolicy(null);
    setReservation(null);
    setDraft(null);
    setHistory(null);
    setPreview(null);
    clearSubmitRetrySnapshot();
    setStep("identity");
    setOtp("");
    setIdentityError(null);
    setOtpError(null);
    setManagementError(null);
    setHistoryError(null);
    setRequestNotice(null);
    setReason("");
    setAcknowledgeFees(false);
    setRequestIdempotencyKey(null);
    setPreviewError(null);
    setIdentityLoading(false);
    setVerifyLoading(false);
    setResendSeconds(0);
    setSessionLoading(false);
    setPreviewLoading(false);
    setSubmitLoading(false);
    setWithdrawingId(null);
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
          Request a booking change
        </h1>
        <p className="mt-3 text-sm leading-6 text-foreground-muted">
          Verify the reservation contact email to request an amendment or
          cancellation. Previews show the current server-calculated outcome
          before anything is submitted.
        </p>
      </header>

      {step === "identity" && (
        <Card className="mt-6" title="Verify your reservation">
          <form className="space-y-4" onSubmit={requestOtp}>
            <Field label="Booking reference" required>
              <Input
                value={bookingReference}
                placeholder="MUNI-…"
                required
                disabled={identityLoading}
                onChange={(event) => setBookingReference(event.target.value)}
              />
            </Field>
            <Field label="Current contact email" required>
              <Input
                type="email"
                value={email}
                required
                disabled={identityLoading}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            {identityError && <Notice tone="danger">{identityError}</Notice>}
            <Button type="submit" loading={identityLoading}>
              Send verification code
            </Button>
            <p className="text-xs leading-5 text-muted-foreground">
              If the details match, we’ll send a six-digit code to the current
              reservation email. Access is temporary and stays in this page’s
              memory only.
            </p>
          </form>
        </Card>
      )}

      {step === "otp" && (
        <Card className="mt-6" title="Enter your verification code">
          <form className="space-y-4" onSubmit={verifyOtp}>
            <p className="text-sm leading-6 text-foreground-muted">
              Check the current contact email for the six-digit code. Codes
              expire after ten minutes.
            </p>
            <Field label="Verification code" required>
              <Input
                value={otp}
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                required
                onChange={(event) =>
                  setOtp(event.target.value.replace(/\D/g, ""))
                }
              />
            </Field>
            {requestNotice && <Notice>{requestNotice}</Notice>}
            {otpError && <Notice tone="danger">{otpError}</Notice>}
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                disabled={identityLoading}
                loading={verifyLoading}
              >
                Verify and continue
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={resendSeconds > 0 || identityLoading || verifyLoading}
                loading={identityLoading}
                onClick={() => void requestOtp()}
              >
                {resendSeconds > 0
                  ? `Resend in ${resendSeconds}s`
                  : "Resend code"}
              </Button>
            </div>
            <Button type="button" variant="link" onClick={startOver}>
              Use different reservation details
            </Button>
          </form>
        </Card>
      )}

      {step === "management" && (
        <div className="mt-6 space-y-5">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <LockKeyhole
                  className="mt-0.5 text-primary"
                  size={18}
                  aria-hidden="true"
                />
                <div>
                  <p className="font-semibold">Temporary booking access</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    This access remains in memory and expires
                    {tokenExpiresAt ? ` ${dateTime(tokenExpiresAt)}` : " soon"}.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={startOver}
              >
                Use another reservation
              </Button>
            </div>
          </Card>
          {managementError && <Notice tone="danger">{managementError}</Notice>}
          {requestNotice && !preview && (
            <Notice tone="success">{requestNotice}</Notice>
          )}
          {sessionLoading ? (
            <Card>
              <p className="text-sm text-muted-foreground">
                Loading booking management…
              </p>
            </Card>
          ) : (
            <>
              {feePolicy && <FeePolicyCard policy={feePolicy} />}
              {!feePolicy && managementToken && (
                <Card>
                  <p className="text-sm text-foreground-muted">
                    The booking fee policy is required before creating a
                    request.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    className="mt-3"
                    onClick={() => void loadManagementSession(managementToken)}
                  >
                    Retry loading booking policy
                  </Button>
                </Card>
              )}
              {feePolicy && reservation && draft && (
                <ChangeRequestCard
                  kind={kind}
                  reservation={reservation}
                  draft={draft}
                  preview={preview}
                  retryableExpiredPreview={Boolean(
                    preview &&
                    requestIdempotencyKey &&
                    submitRetrySnapshot.current?.previewToken ===
                      preview.previewToken &&
                    submitRetrySnapshot.current.idempotencyKey ===
                      requestIdempotencyKey,
                  )}
                  reason={reason}
                  acknowledgeFees={acknowledgeFees}
                  previewLoading={previewLoading}
                  submitLoading={submitLoading}
                  error={previewError}
                  notice={requestNotice}
                  onKindChange={selectKind}
                  onDraftChange={updateDraft}
                  onReasonChange={(value) => {
                    setReason(value);
                    setRequestIdempotencyKey(null);
                    clearSubmitRetrySnapshot();
                  }}
                  onAcknowledgeChange={setAcknowledgeFees}
                  onPreview={previewChange}
                  onSubmit={submitRequest}
                />
              )}
              <HistoryCard
                history={history}
                error={historyError}
                withdrawingId={withdrawingId}
                onWithdraw={withdrawRequest}
              />
            </>
          )}
        </div>
      )}
    </main>
  );
}

function FeePolicyCard({ policy }: { policy: BookingFeePolicy }) {
  return (
    <Card title="Booking change policy">
      <div className="grid gap-4 text-sm sm:grid-cols-3">
        <Detail label="Amendment fee" value={money(policy.bookingChangeFee)} />
        <Detail
          label="Cancellation fee"
          value={money(policy.bookingCancellationFee)}
        />
        <Detail label="Approval" value="Staff review required" />
      </div>
      <p className="mt-4 border-t border-border-soft pt-3 text-xs leading-5 text-muted-foreground">
        The fee is only assessed if staff approve the request. Every preview is
        time-limited and must be acknowledged before submission.
      </p>
    </Card>
  );
}

function ChangeRequestCard({
  kind,
  reservation,
  draft,
  preview,
  retryableExpiredPreview,
  reason,
  acknowledgeFees,
  previewLoading,
  submitLoading,
  error,
  notice,
  onKindChange,
  onDraftChange,
  onReasonChange,
  onAcknowledgeChange,
  onPreview,
  onSubmit,
}: {
  kind: ChangeKind;
  reservation: PublicReservation;
  draft: AmendmentDraft;
  preview: BookingManagementPreview | null;
  retryableExpiredPreview: boolean;
  reason: string;
  acknowledgeFees: boolean;
  previewLoading: boolean;
  submitLoading: boolean;
  error: string | null;
  notice: string | null;
  onKindChange: (kind: ChangeKind) => void;
  onDraftChange: <K extends keyof AmendmentDraft>(
    key: K,
    value: AmendmentDraft[K],
  ) => void;
  onReasonChange: (value: string) => void;
  onAcknowledgeChange: (value: boolean) => void;
  onPreview: (event: FormEvent<HTMLFormElement>) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  const previewExpired = preview
    ? Date.parse(preview.expiresAt) <= Date.now()
    : false;
  const inputsDisabled = previewLoading || submitLoading;
  return (
    <Card title="Create a request">
      {error && <Notice tone="danger">{error}</Notice>}
      <div className="mb-5 flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={kind === "AMENDMENT" ? "soft-primary" : "secondary"}
          disabled={inputsDisabled}
          onClick={() => onKindChange("AMENDMENT")}
        >
          Request a change
        </Button>
        <Button
          type="button"
          size="sm"
          variant={kind === "CANCELLATION" ? "soft-primary" : "secondary"}
          disabled={inputsDisabled}
          onClick={() => onKindChange("CANCELLATION")}
        >
          Request cancellation
        </Button>
      </div>
      <form className="space-y-4" onSubmit={onPreview}>
        {kind === "AMENDMENT" ? (
          <>
            <div className="rounded-lg border border-border-soft bg-background px-3.5 py-3 text-sm">
              <p className="font-semibold">{reservation.package.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Package and extras remain tied to this reservation in this first
                request flow. The server will re-price the proposed dates,
                guests and contact details.
              </p>
              {reservation.extras.length > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Included extras:{" "}
                  {reservation.extras
                    .map((extra) => `${extra.name} ×${extra.quantity}`)
                    .join(", ")}
                </p>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Voucher code">
                <Input
                  value={draft.voucherCode}
                  disabled={inputsDisabled}
                  onChange={(event) =>
                    onDraftChange(
                      "voucherCode",
                      event.target.value.toUpperCase(),
                    )
                  }
                />
              </Field>
              <Field label="New start date" required>
                <Input
                  type="date"
                  value={draft.startDate}
                  required
                  disabled={inputsDisabled}
                  onChange={(event) =>
                    onDraftChange("startDate", event.target.value)
                  }
                />
              </Field>
              <Field label="New end date">
                <Input
                  type="date"
                  value={draft.endDate}
                  disabled={inputsDisabled}
                  onChange={(event) =>
                    onDraftChange("endDate", event.target.value)
                  }
                />
              </Field>
              <Field label="Guest count" required>
                <Input
                  type="number"
                  min={1}
                  step={1}
                  value={draft.guestCount}
                  required
                  disabled={inputsDisabled}
                  onChange={(event) =>
                    onDraftChange("guestCount", event.target.value)
                  }
                />
              </Field>
              <Field label="Phone" required>
                <Input
                  value={draft.phone}
                  required
                  disabled={inputsDisabled}
                  onChange={(event) =>
                    onDraftChange("phone", event.target.value)
                  }
                />
              </Field>
              <Field label="First name" required>
                <Input
                  value={draft.firstName}
                  required
                  disabled={inputsDisabled}
                  onChange={(event) =>
                    onDraftChange("firstName", event.target.value)
                  }
                />
              </Field>
              <Field label="Last name" required>
                <Input
                  value={draft.lastName}
                  required
                  disabled={inputsDisabled}
                  onChange={(event) =>
                    onDraftChange("lastName", event.target.value)
                  }
                />
              </Field>
            </div>
            <Field label="Contact email">
              <Input
                type="email"
                value={draft.email}
                disabled={inputsDisabled}
                onChange={(event) => onDraftChange("email", event.target.value)}
              />
            </Field>
            <label className="block text-[12.5px] font-semibold text-foreground-soft">
              <span className="mb-1.5 block">Special requests</span>
              <textarea
                value={draft.specialRequests}
                rows={3}
                disabled={inputsDisabled}
                className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2.25 font-body text-[13.5px] font-normal text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                onChange={(event) =>
                  onDraftChange("specialRequests", event.target.value)
                }
              />
            </label>
          </>
        ) : (
          <div className="rounded-lg border border-border-soft bg-background px-3.5 py-3 text-sm">
            <p className="font-semibold">Cancel {reservation.package.name}</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              The server will calculate the current refundable amount and
              cancellation fee from this booking’s payments and state.
            </p>
          </div>
        )}
        <Button type="submit" loading={previewLoading} disabled={submitLoading}>
          <CalendarClock aria-hidden="true" size={15} />
          Create fresh preview
        </Button>
      </form>

      {preview && (
        <form
          className="mt-5 space-y-4 border-t border-border-soft pt-5"
          onSubmit={onSubmit}
        >
          <div className="rounded-lg border border-primary/20 bg-primary-soft px-3.5 py-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold tracking-[0.12em] text-primary uppercase">
                  Server preview ·{" "}
                  {preview.kind === "AMENDMENT" ? "Change" : "Cancellation"}
                </p>
                <p className="mt-1 text-xs text-foreground-muted">
                  Booking version {preview.bookingVersion} · expires{" "}
                  {dateTime(preview.expiresAt)}
                </p>
              </div>
              {previewExpired && (
                <span className="text-xs font-semibold text-destructive">
                  Expired
                </span>
              )}
            </div>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <Detail
                label="Quoted fee"
                value={money(preview.feeQuote.appliedFee)}
              />
              <Detail
                label="Revised charges"
                value={money(preview.feeQuote.revisedCharges)}
              />
              <Detail
                label="Maximum refund"
                value={money(preview.maximumRefund)}
              />
              <Detail label="Balance due" value={money(preview.balanceDue)} />
              <Detail
                label="Available payments"
                value={money(preview.feeQuote.availablePayments)}
              />
              <Detail
                label="Net refund"
                value={money(preview.feeQuote.netRefund)}
              />
            </dl>
            {preview.proposal && (
              <ProposalSummary proposal={preview.proposal} />
            )}
          </div>
          <Field label="Reason for request" required>
            <Input
              value={reason}
              maxLength={1000}
              required
              disabled={submitLoading}
              placeholder="Tell the resort what you need changed"
              onChange={(event) => onReasonChange(event.target.value)}
            />
          </Field>
          <label className="flex items-start gap-2 text-sm text-foreground-muted">
            <input
              type="checkbox"
              checked={acknowledgeFees}
              disabled={submitLoading}
              className="mt-0.5 size-4 accent-primary"
              onChange={(event) => onAcknowledgeChange(event.target.checked)}
            />
            <span>
              I have reviewed and acknowledge the server-calculated fee, refund
              and balance amounts above.
            </span>
          </label>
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
            loading={submitLoading}
            disabled={
              (previewExpired && !retryableExpiredPreview) ||
              !acknowledgeFees ||
              !reason.trim()
            }
          >
            Submit request for staff review
          </Button>
          <p className="text-xs leading-5 text-muted-foreground">
            Submission creates a review request. It does not charge the fee or
            change the reservation until staff approval.
          </p>
        </form>
      )}
    </Card>
  );
}

function HistoryCard({
  history,
  error,
  withdrawingId,
  onWithdraw,
}: {
  history: GuestBookingChangeList | null;
  error: string | null;
  withdrawingId: string | null;
  onWithdraw: (id: string) => void;
}) {
  return (
    <Card title="Request history">
      {error && <Notice tone="danger">{error}</Notice>}
      {history?.data.length ? (
        <ul className={error ? "mt-3 space-y-3" : "space-y-3"}>
          {history.data.map((request) => (
            <li
              key={request.id}
              className="rounded-lg border border-border-soft px-3.5 py-3 text-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {request.kind === "AMENDMENT"
                      ? "Booking change"
                      : request.kind === "CANCELLATION"
                        ? "Cancellation"
                        : "Revision hold"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {dateTime(request.createdAt)} · booking version{" "}
                    {request.bookingVersion}
                  </p>
                </div>
                <span className="rounded-full bg-background px-2.5 py-1 text-xs font-semibold">
                  {request.status.replaceAll("_", " ")}
                </span>
              </div>
              {request.guestReason && (
                <p className="mt-2 text-xs text-foreground-muted">
                  Reason: {request.guestReason}
                </p>
              )}
              {request.guestMessage && (
                <p className="mt-2 text-xs text-foreground-muted">
                  {request.guestMessage}
                </p>
              )}
              {request.feeQuote && (
                <div className="mt-3 grid gap-2 text-xs text-muted-foreground sm:grid-cols-3">
                  <span>Fee {money(request.feeQuote.appliedFee)}</span>
                  <span>Refund {money(request.feeQuote.netRefund)}</span>
                  <span>Balance {money(request.feeQuote.balanceDue)}</span>
                </div>
              )}
              {request.settlement && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Settled: refund {money(request.settlement.refundedAmount)} ·
                  remaining {money(request.settlement.remainingAmount)}
                </p>
              )}
              {request.source === "GUEST" &&
                (request.status === "PENDING" ||
                  request.status === "AWAITING_CONTACT") && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="mt-3"
                    loading={withdrawingId === request.id}
                    onClick={() => onWithdraw(request.id)}
                  >
                    Withdraw pending request
                  </Button>
                )}
            </li>
          ))}
        </ul>
      ) : !error ? (
        <p className="text-sm text-muted-foreground">
          No booking-management requests found.
        </p>
      ) : null}
    </Card>
  );
}

function ProposalSummary({
  proposal,
}: {
  proposal: BookingManagementProposal;
}) {
  return (
    <div className="mt-4 border-t border-primary/15 pt-3 text-xs text-foreground-muted">
      <p className="font-semibold text-foreground">Proposed booking</p>
      <p className="mt-1">
        {proposal.package.name} · {proposal.stay.startDate} –{" "}
        {proposal.stay.endDate} · {proposal.stay.guestCount} guest
        {proposal.stay.guestCount === 1 ? "" : "s"}
      </p>
      <p className="mt-1">
        {proposal.contact.firstName} {proposal.contact.lastName} ·{" "}
        {proposal.contact.email ?? "No email recorded"}
      </p>
      <p className="mt-1">
        Proposed total:{" "}
        <span className="font-semibold">
          {money(proposal.pricing.totalAmount)}
        </span>
      </p>
      {proposal.extras.length > 0 && (
        <p className="mt-1">
          Extras:{" "}
          {proposal.extras
            .map((extra) => `${extra.name} ×${extra.quantity}`)
            .join(", ")}
        </p>
      )}
      <VoucherPricingEvidence pricing={proposal.pricing} />
      <PricingBreakdownList
        breakdown={proposal.pricing.breakdown}
        title="Proposed server pricing breakdown"
      />
    </div>
  );
}

function Notice({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "danger" | "success";
}) {
  const toneClass =
    tone === "danger"
      ? "bg-destructive-soft text-destructive"
      : tone === "success"
        ? "bg-success-soft text-success"
        : "bg-background text-foreground-muted";
  return (
    <p
      role={tone === "danger" ? "alert" : "status"}
      aria-live={tone === "danger" ? "assertive" : "polite"}
      className={`rounded-lg px-3.5 py-3 text-sm leading-5 ${toneClass}`}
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
