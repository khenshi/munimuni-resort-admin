"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { Button, Card, Field, Input } from "@/components/ui";
import { getValidationErrorMessage, ApiRequestError } from "@/lib/api";
import { lookupBookingPaymentRequest } from "@/lib/booking-payments/booking-payments-api";
import { getSavedBookingPaymentLookup } from "@/lib/booking-payments/saved-lookup";
import type {
  BookingPaymentConflict,
  BookingPaymentRequest,
  BookingPaymentRequestStatus,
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
  REQUIRES_RECONCILIATION: {
    title: "Reconciliation required",
    message:
      "The request could not hold inventory and cannot be approved directly. Do not assume that a booking or refund exists.",
    tone: "danger",
  },
  APPROVED: {
    title: "Payment approved and booking confirmed",
    message:
      "Staff verified the full payment and the backend created a confirmed reservation.",
    tone: "primary",
  },
  REJECTED: {
    title: "Payment request rejected",
    message:
      "The proof was rejected and the request-owned inventory hold was released. Start again with fresh availability and a new quote.",
    tone: "danger",
  },
};

const conflictLabels: Record<BookingPaymentConflict, string> = {
  PRICE_CHANGED: "The authoritative package price changed.",
  INVENTORY_UNAVAILABLE: "Inventory was no longer available.",
  AMOUNT_MISMATCH: "The claimed payment did not match the required total.",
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
  if (error.status === 404)
    return "No payment request matched that reference and email address.";
  if (error.status === 429)
    return "Too many lookup attempts. Please wait before trying again.";
  if (error.status === 502)
    return "The request exists, but private proof access could not be refreshed. Try again shortly.";
  if (error.status === 503)
    return "The booking service is temporarily unavailable.";
  return error.message;
}

export function PaymentRequestLookupView() {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [request, setRequest] = useState<BookingPaymentRequest | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = getSavedBookingPaymentLookup();
    if (saved) {
      setReference(saved.reference);
      setEmail(saved.email);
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
          email: email.trim().toLowerCase(),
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
          Enter the request reference and the same email address used during
          checkout. This refreshes the current review state and private proof
          link.
        </p>
      </header>
      <Card className="mt-6">
        <form
          className="grid gap-4 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={submit}
        >
          <Field label="Request reference" required>
            <Input
              value={reference}
              placeholder="PAYREQ-…"
              required
              onChange={(event) => setReference(event.target.value)}
            />
            <FieldError message={errors.reference} />
          </Field>
          <Field label="Checkout email" required>
            <Input
              type="email"
              value={email}
              maxLength={320}
              autoComplete="email"
              required
              onChange={(event) => setEmail(event.target.value)}
            />
            <FieldError message={errors.email} />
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

function RequestDetails({ request }: { request: BookingPaymentRequest }) {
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
          {copy.message}
        </p>
        {request.conflict && (
          <p className="mt-2 text-sm font-medium text-destructive">
            {conflictLabels[request.conflict]}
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
        <Detail label="Required total" value={money(request.totalAmount)} />
        <Detail label="Submitted amount" value={money(request.amount)} />
        <Detail
          label="Payment method"
          value={request.method.replaceAll("_", " ")}
        />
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

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4">
        <p className="text-xs text-muted-foreground">
          Private proof access expires {dateTime(request.proof.expiresAt)}. Use
          Refresh to request a new temporary link.
        </p>
        <a
          href={request.proof.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center rounded-[9px] border border-border bg-surface px-3 py-2 text-sm font-semibold hover:border-primary"
        >
          View submitted proof
        </a>
      </div>
    </Card>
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

function FieldError({ message }: { message?: string }) {
  return message ? (
    <p className="mt-1 text-xs text-destructive">{message}</p>
  ) : null;
}
