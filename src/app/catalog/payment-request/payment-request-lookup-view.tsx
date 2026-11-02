"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { Button, Card, Field, Input } from "@/components/ui";
import { getValidationErrorMessage, ApiRequestError } from "@/lib/api";
import { lookupBookingPaymentRequest } from "@/lib/booking-payments/booking-payments-api";
import { getSavedBookingPaymentLookup } from "@/lib/booking-payments/saved-lookup";
import type {
  BookingPaymentRequestStatus,
  BookingPaymentRejectionCode,
  PublicBookingPaymentRequest,
} from "@/lib/booking-payments/types";

const statusCopy: Record<
  BookingPaymentRequestStatus,
  { title: string; message: string; tone: "primary" | "danger" | "neutral" }
> = {
  PENDING_REVIEW: {
    title: "Awaiting staff review",
    message:
      "Your proof was accepted for review and inventory is held. This is not yet a confirmed booking.",
    tone: "primary",
  },
  APPROVED: {
    title: "Payment approved and booking confirmed",
    message:
      "Staff verified the submitted payment and the backend created a confirmed reservation.",
    tone: "primary",
  },
  REJECTED: {
    title: "Payment request rejected",
    message:
      "The proof was rejected and did not create a payment or reservation. Start again with a fresh payment window.",
    tone: "danger",
  },
};

const rejectionLabels: Partial<Record<BookingPaymentRejectionCode, string>> = {
  PAYMENT_WINDOW_EXPIRED:
    "The payment window expired before the proof was received.",
  AMOUNT_MISMATCH: "The submitted amount did not match the required amount.",
  INVENTORY_UNAVAILABLE: "The held inventory was no longer available.",
  PAYMENT_PROOF_INVALID: "The submitted proof could not be accepted.",
  PRICE_CHANGED: "The authoritative package price changed.",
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

function lookupError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The payment request could not be loaded. Please try again.";
  if (error.status === 404) return "No payment request matched that reference.";
  if (error.status === 429)
    return "Too many lookup attempts. Please wait before trying again.";
  if (error.status === 502)
    return "The payment request response could not be verified. Try again shortly.";
  if (error.status === 503)
    return "The booking service is temporarily unavailable.";
  return error.message;
}

export function PaymentRequestLookupView() {
  const [reference, setReference] = useState("");
  const [request, setRequest] = useState<PublicBookingPaymentRequest | null>(
    null,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = getSavedBookingPaymentLookup();
    if (saved) {
      setReference(saved.reference);
    }
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setErrors({});
    try {
      setRequest(
        await lookupBookingPaymentRequest({
          reference: reference.trim().toUpperCase(),
        }),
      );
    } catch (caught: unknown) {
      setRequest(null);
      if (caught instanceof ApiRequestError) {
        const fieldErrors = Object.fromEntries(
          (caught.body?.errors ?? [])
            .filter((issue) => typeof issue.path[0] === "string")
            .map((issue) => [
              String(issue.path[0]),
              getValidationErrorMessage(issue),
            ]),
        );
        setErrors(fieldErrors);
        if (Object.keys(fieldErrors).length === 0)
          setError(lookupError(caught));
      } else {
        setError(lookupError(caught));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-250 px-4 py-10 sm:px-6">
      <Link
        href="/catalog"
        className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Back to catalog
      </Link>
      <header className="mt-6">
        <p className="font-accent text-xs font-semibold tracking-[0.18em] text-primary uppercase">
          Customer booking
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em]">
          Check payment-request status
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-foreground-muted">
          Enter the request reference to refresh its current review state.
        </p>
      </header>
      <Card className="mt-6">
        <form className="grid gap-4 sm:grid-cols-[1fr_auto]" onSubmit={submit}>
          <Field label="Request reference" required>
            <Input
              value={reference}
              placeholder="PAYREQ-…"
              required
              onChange={(event) => setReference(event.target.value)}
            />
            <FieldError message={errors.reference} />
          </Field>
          <div className="flex items-end">
            <Button type="submit" disabled={loading}>
              <RefreshCw aria-hidden="true" size={15} />
              {loading ? "Checking…" : request ? "Refresh" : "Check status"}
            </Button>
          </div>
        </form>
        {error && (
          <p
            role="alert"
            className="mt-5 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
      </Card>
      {request && <RequestDetails request={request} />}
    </main>
  );
}

function RequestDetails({ request }: { request: PublicBookingPaymentRequest }) {
  const copy = statusCopy[request.status];
  return (
    <Card className="mt-5">
      <section
        role="status"
        className={`rounded-xl border p-4 ${
          copy.tone === "danger"
            ? "border-destructive/25 bg-destructive-soft"
            : copy.tone === "primary"
              ? "border-primary/25 bg-primary-soft"
              : "border-border bg-background"
        }`}
      >
        <h2 className="text-lg font-bold">{copy.title}</h2>
        <p className="mt-2 text-sm leading-6 text-foreground-muted">
          {request.status === "PENDING_REVIEW" && !request.inventoryHeld
            ? "Your proof is awaiting staff review. The server reports no inventory hold; no booking is confirmed yet."
            : copy.message}
        </p>
        {request.rejectionCode && (
          <p className="mt-2 text-sm font-medium text-destructive">
            {rejectionLabels[request.rejectionCode] ??
              request.rejectionCode.replaceAll("_", " ")}
          </p>
        )}
        {request.rejectionReason && (
          <p className="mt-2 text-sm text-foreground-muted">
            Reason: {request.rejectionReason}
          </p>
        )}
      </section>

      <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <Detail label="Request reference" value={request.reference} />
        <Detail label="Status" value={request.status.replaceAll("_", " ")} />
        <Detail
          label="Inventory held"
          value={request.inventoryHeld ? "Yes" : "No"}
        />
        <Detail label="Package" value={request.booking.package.name} />
        <Detail
          label="Guests"
          value={String(request.booking.stay.guestCount)}
        />
        <Detail
          label="Stay dates"
          value={`${request.booking.stay.startDate} – ${request.booking.stay.endDate}`}
        />
        <Detail label="Payment option" value={paymentOptionLabel(request)} />
        <Detail
          label="Required initial amount"
          value={money(request.requiredInitialAmount)}
        />
        <Detail label="Full booking total" value={money(request.totalAmount)} />
        <Detail label="Submitted amount" value={money(request.amount)} />
        <Detail label="Submitted" value={dateTime(request.submittedAt)} />
        <Detail
          label="Reviewed"
          value={
            request.reviewedAt
              ? dateTime(request.reviewedAt)
              : "Not yet reviewed"
          }
        />
        {request.bookingReference && (
          <Detail label="Booking reference" value={request.bookingReference} />
        )}
      </dl>

      <div className="mt-5 border-t border-border-soft pt-4">
        <p className="text-xs text-muted-foreground">
          This page shows the current review result. Keep your request reference
          if you need to check again later.
        </p>
      </div>
    </Card>
  );
}

function paymentOptionLabel(request: PublicBookingPaymentRequest): string {
  return request.paymentOption === "DOWNPAYMENT"
    ? `Downpayment (${request.downpaymentPercentage}%)`
    : "Full payment";
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 break-words font-medium">{value}</dd>
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <p className="mt-1 text-xs text-destructive">{message}</p>
  ) : null;
}
