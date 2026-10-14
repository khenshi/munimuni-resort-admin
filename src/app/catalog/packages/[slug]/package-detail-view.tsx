"use client";

import Link from "next/link";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useState,
  type ComponentProps,
  type FormEvent,
} from "react";
import {
  AlertCircle,
  ArrowLeft,
  BedDouble,
  Check,
  Clock3,
  UsersRound,
} from "lucide-react";
import { BookingExtrasPicker } from "@/components/booking/booking-extras-picker";
import { BookingQuoteDetails } from "@/components/booking/booking-quote-details";
import { usePublicBookingExtras } from "@/components/booking/use-public-booking-extras";
import {
  Button,
  Card,
  Field,
  Input,
  MediaImageView,
  Select,
} from "@/components/ui";
import {
  getValidationErrorMessage,
  ApiRequestError,
  getIdempotencyAttempt,
  type IdempotencyAttempt,
} from "@/lib/api";
import { submitBookingPaymentRequest } from "@/lib/booking-payments/booking-payments-api";
import { saveBookingPaymentLookup } from "@/lib/booking-payments/saved-lookup";
import type { BookingPaymentRequest } from "@/lib/booking-payments/types";
import type { BookingExtraSelection } from "@/lib/booking-extras";
import { listActivePaymentAccounts } from "@/lib/payment-accounts/payment-accounts-api";
import type { PublicPaymentAccount } from "@/lib/payment-accounts/types";
import {
  formatPackagePricing,
  getPublicPackageAvailability,
  getPublicPackage,
  quotePublicReservation,
} from "@/lib/catalog/public-catalog-api";
import type {
  PackageAvailability,
  PackageUnavailableReason,
  PublicPackage,
  PublicReservationQuote,
} from "@/lib/catalog/types";
import { selectPackageCoverImage } from "@/lib/media/types";

export function PackageDetailView({ slug }: { slug: string }) {
  const [item, setItem] = useState<PublicPackage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPackage = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      setItem(await getPublicPackage(slug));
    } catch (caught: unknown) {
      setError(
        caught instanceof ApiRequestError
          ? caught.message
          : "The package could not be loaded. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadPackage();
  }, [loadPackage]);

  return (
    <main className="mx-auto max-w-250 px-4 py-10 sm:px-6">
      <Link
        href="/catalog"
        className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        Back to catalog
      </Link>

      {isLoading ? (
        <Card className="mt-6">
          <p
            className="py-20 text-center text-sm text-muted-foreground"
            role="status"
          >
            Loading package&hellip;
          </p>
        </Card>
      ) : error ? (
        <Card className="mt-6">
          <div className="flex min-h-56 flex-col items-center justify-center gap-4 px-5 text-center">
            <h1 className="text-xl font-bold">Package unavailable</h1>
            <p role="alert" className="max-w-lg text-sm text-destructive">
              {error}
            </p>
            <Button variant="secondary" onClick={() => void loadPackage()}>
              Retry
            </Button>
          </div>
        </Card>
      ) : item ? (
        <article className="mt-6 space-y-5">
          <Card>
            <MediaImageView
              image={selectPackageCoverImage(item.images, item.requirements)}
              fallbackLabel={item.name}
              fallbackSrc="/images/accommodation-placeholder.svg"
              className="mb-5 max-h-96 w-full rounded-xl"
              priority
            />
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold tracking-[0.16em] text-primary uppercase">
                  {item.type === "DAY_TOUR" ? "Day tour" : "Overnight package"}
                </p>
                <h1 className="mt-2 text-3xl font-bold tracking-[-0.04em]">
                  {item.name}
                </h1>
                {item.description && (
                  <p className="mt-4 text-sm leading-7 text-foreground-muted">
                    {item.description}
                  </p>
                )}
              </div>
              <div className="rounded-xl bg-primary-soft px-5 py-4 text-right">
                <p className="text-lg font-bold text-primary">
                  {formatPackagePricing(item)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {item.maxGuests !== null
                    ? `Maximum ${item.maxGuests} guests`
                    : item.includedGuests !== null
                      ? `Good for ${item.includedGuests} guests`
                      : "Per-guest admission"}
                </p>
              </div>
            </div>
          </Card>

          <div className="grid gap-5 md:grid-cols-2">
            <Card title="Package inclusions">
              {item.inclusions.length > 0 ? (
                <ul className="space-y-3">
                  {item.inclusions.map((inclusion, index) => (
                    <li
                      key={`${index}-${inclusion}`}
                      className="flex gap-3 text-sm leading-6"
                    >
                      <Check
                        aria-hidden="true"
                        size={17}
                        className="mt-1 shrink-0 text-primary"
                      />
                      <span>{inclusion}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No inclusions are listed.
                </p>
              )}
            </Card>

            <Card title="Guest coverage">
              <div className="space-y-4 text-sm">
                <p className="flex items-center gap-3">
                  <UsersRound
                    aria-hidden="true"
                    size={18}
                    className="text-primary"
                  />
                  Up to {item.maxGuests} guests
                </p>
                {item.includedGuests !== null && (
                  <p className="text-foreground-muted">
                    Entrance for {item.includedGuests} guests is included in the
                    fixed package price.
                  </p>
                )}
              </div>
            </Card>
          </div>

          {item.requirements.length > 0 && (
            <Card title="Accommodation composition">
              <ul className="grid gap-3 md:grid-cols-2">
                {item.requirements.map((requirement) => (
                  <li
                    key={requirement.accommodationType.id}
                    className="flex items-center gap-3 rounded-lg bg-background p-3 text-sm"
                  >
                    <BedDouble
                      aria-hidden="true"
                      size={18}
                      className="shrink-0 text-primary"
                    />
                    <span className="flex-1 font-medium">
                      {requirement.accommodationType.name}
                    </span>
                    <span className="text-muted-foreground">
                      × {requirement.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <QuoteCard item={item} />
        </article>
      ) : null}
    </main>
  );
}

const reasonLabels: Record<PackageUnavailableReason, string> = {
  GUEST_LIMIT_EXCEEDED: "The requested party exceeds this package's limit.",
  DAY_TOUR_CAPACITY_EXCEEDED:
    "The resort's remaining day-tour capacity is insufficient.",
  ACCOMMODATION_UNAVAILABLE:
    "The required accommodation units are not available for these dates.",
};

function manilaToday(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}

function requestError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Availability and pricing could not be checked. Please try again.";
  if (error.status === 404)
    return "This package is no longer available in the public catalog.";
  if (error.status === 409)
    return `${error.message} Refresh the package before trying again.`;
  if (error.status === 429)
    return "Too many availability checks. Please wait before trying again.";
  if (error.status === 503)
    return "The booking service is temporarily unavailable.";
  return error.message;
}

function QuoteCard({ item }: { item: PublicPackage }) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [guestCount, setGuestCount] = useState("1");
  const [availability, setAvailability] = useState<PackageAvailability | null>(
    null,
  );
  const [quote, setQuote] = useState<PublicReservationQuote | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedExtras, setSelectedExtras] = useState<BookingExtraSelection[]>(
    [],
  );
  const extraOptions = usePublicBookingExtras(item.type);

  function changed() {
    setAvailability(null);
    setQuote(null);
    setError(null);
    setErrors({});
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};
    if (!startDate) {
      nextErrors.startDate = "Choose an arrival date.";
    } else if (startDate < manilaToday()) {
      nextErrors.startDate = "Arrival date cannot be in the past.";
    }
    if (item.type === "OVERNIGHT" && (!endDate || endDate <= startDate))
      nextErrors.endDate = "Checkout must be after the arrival date.";
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      setAvailability(null);
      setQuote(null);
      return;
    }

    const input = {
      startDate,
      ...(item.type === "OVERNIGHT" && { endDate }),
      guestCount: Number(guestCount),
    };
    setLoading(true);
    setError(null);
    setErrors({});
    setAvailability(null);
    setQuote(null);
    try {
      const result = await getPublicPackageAvailability(item.slug, input);
      setAvailability(result);
      if (result.available) {
        setQuote(
          await quotePublicReservation({
            packageId: item.id,
            ...input,
            selectedExtras,
          }),
        );
      }
    } catch (caught: unknown) {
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
          setError(requestError(caught));
      } else {
        setError(requestError(caught));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Card title="Check dates and authoritative price">
      <p className="mb-5 text-sm leading-6 text-foreground-muted">
        Availability is checked first, then the backend calculates the current
        payment quote and any available downpayment terms. Neither step holds
        inventory or creates a booking.
      </p>
      <form className="grid gap-4 md:grid-cols-3" onSubmit={submit}>
        <Field label="Arrival date" required>
          <Input
            type="date"
            min={manilaToday()}
            value={startDate}
            required
            onChange={(event) => {
              setStartDate(event.target.value);
              changed();
            }}
          />
          <FieldError message={errors.startDate} />
        </Field>
        {item.type === "OVERNIGHT" && (
          <Field label="Checkout date" required>
            <Input
              type="date"
              min={startDate || manilaToday()}
              value={endDate}
              required
              onChange={(event) => {
                setEndDate(event.target.value);
                changed();
              }}
            />
            <FieldError message={errors.endDate} />
          </Field>
        )}
        <Field label="Number of guests" required>
          <Input
            type="number"
            min={1}
            max={item.maxGuests ?? 1000}
            step={1}
            value={guestCount}
            required
            onChange={(event) => {
              setGuestCount(event.target.value);
              changed();
            }}
          />
          <FieldError message={errors.guestCount} />
        </Field>
        <div className="flex items-end md:col-span-3">
          <Button type="submit" disabled={loading}>
            {loading ? "Checking…" : "Check availability and price"}
          </Button>
        </div>
      </form>
      <div className="mt-5">
        <BookingExtrasPicker
          extras={extraOptions.extras}
          selected={selectedExtras}
          loading={extraOptions.loading}
          error={extraOptions.error}
          disabled={loading}
          onRetry={extraOptions.retry}
          onChange={(next) => {
            setSelectedExtras(next);
            setAvailability(null);
            setQuote(null);
          }}
        />
      </div>
      {error && (
        <p
          role="alert"
          className="mt-5 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {availability && !availability.available && (
        <div
          role="status"
          className="mt-5 rounded-xl border border-destructive/25 bg-destructive-soft p-4"
        >
          <p className="flex items-center gap-2 font-semibold text-destructive">
            <AlertCircle aria-hidden="true" size={17} />
            Not available for these details
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground-muted">
            {availability.unavailableReasons.map((reason) => (
              <li key={reason}>{reasonLabels[reason]}</li>
            ))}
          </ul>
          <CapacityDetails availability={availability} />
        </div>
      )}
      {quote && (
        <>
          <QuoteResult quote={quote} />
          <CheckoutForm quote={quote} selectedExtras={selectedExtras} />
        </>
      )}
    </Card>
  );
}

function QuoteResult({ quote }: { quote: PublicReservationQuote }) {
  return (
    <section className="mt-5 rounded-xl border border-primary/25 bg-primary-soft p-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-semibold text-primary">Available at this moment</p>
          <p className="mt-1 text-sm text-foreground-muted">
            {quote.stay.guestCount} guest
            {quote.stay.guestCount === 1 ? "" : "s"}
            {quote.package.type === "OVERNIGHT"
              ? ` · ${quote.stay.numberOfNights} night${quote.stay.numberOfNights === 1 ? "" : "s"}`
              : " · Day tour"}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {quote.payment.fullPaymentRequired
              ? "Full payment required"
              : "Full booking total"}
          </p>
          <p className="mt-1 text-xl font-bold text-primary">
            {money(quote.payment.fullAmount ?? quote.pricing.totalAmount)}
          </p>
          {!quote.payment.fullPaymentRequired && (
            <p className="mt-1 text-xs text-foreground-muted">
              Downpayment available: {money(quote.payment.requiredAmount)}
              {quote.payment.downpaymentPercentage
                ? ` (${quote.payment.downpaymentPercentage}%)`
                : ""}
            </p>
          )}
        </div>
      </div>
      <BookingQuoteDetails quote={quote} />
      <p className="mt-4 flex gap-2 text-xs leading-5 text-foreground-muted">
        <Clock3 aria-hidden="true" size={15} className="mt-0.5 shrink-0" />
        Times use {quote.schedule.timezone}. This quote is non-binding and does
        not hold inventory. Availability and price will be checked again when
        checkout and payment proof are submitted.
      </p>
      <CapacityDetails availability={quote.availability} />
    </section>
  );
}

const maximumProofSize = 5 * 1024 * 1024;
const acceptedProofTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function checkoutError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The payment request could not be submitted. Please try again.";
  if (error.status === 404)
    return "The quoted package is no longer available. Request a new quote.";
  if (error.status === 409)
    return `${error.message} Refresh availability and request a new quote before changing the submission.`;
  if (error.status === 429)
    return "Too many submission attempts. Please wait before trying again.";
  if (error.status === 502 || error.status === 503)
    return "The request may already have been recorded. Retry the identical submission so the same idempotency key can recover its result.";
  return error.message;
}

function CheckoutForm({
  quote,
  selectedExtras,
}: {
  quote: PublicReservationQuote;
  selectedExtras: BookingExtraSelection[];
}) {
  const fullPaymentAmount =
    quote.payment.fullAmount ?? quote.pricing.totalAmount;
  const [paymentOption, setPaymentOption] = useState<"FULL" | "DOWNPAYMENT">(
    "FULL",
  );
  const [amount, setAmount] = useState(fullPaymentAmount);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<IdempotencyAttempt | null>(null);
  const [receipt, setReceipt] = useState<BookingPaymentRequest | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [paymentAccounts, setPaymentAccounts] = useState<
    PublicPaymentAccount[] | null
  >(null);
  const [paymentAccountsError, setPaymentAccountsError] = useState(false);
  const requiredAmount =
    paymentOption === "DOWNPAYMENT"
      ? quote.payment.requiredAmount
      : fullPaymentAmount;

  useEffect(() => {
    let current = true;
    setPaymentAccounts(null);
    setPaymentAccountsError(false);
    void listActivePaymentAccounts()
      .then((accounts) => {
        if (current) setPaymentAccounts(accounts);
      })
      .catch(() => {
        if (current) setPaymentAccountsError(true);
      });
    return () => {
      current = false;
    };
  }, [quote.package.id]);

  function selectProof(selected: File | null) {
    setFileError(null);
    setFile(null);
    if (!selected) return;
    if (!acceptedProofTypes.has(selected.type)) {
      setFileError("Choose one JPEG, PNG, or WebP image.");
      return;
    }
    if (selected.size > maximumProofSize) {
      setFileError("The payment proof must be no larger than 5 MB.");
      return;
    }
    setFile(selected);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (quote.stay.startDate < manilaToday()) {
      setError(
        "This quote's arrival date is now in the past. Check availability and request a new quote.",
      );
      return;
    }
    if (!file) {
      setFileError("Choose one payment-proof image.");
      return;
    }
    const data = new FormData(event.currentTarget);
    const externalReference = String(
      data.get("externalReference") ?? "",
    ).trim();
    if (!externalReference) {
      setErrors({ externalReference: "Enter the payment reference." });
      return;
    }
    const inputWithoutKey = {
      packageId: quote.package.id,
      startDate: quote.stay.startDate,
      ...(quote.package.type === "OVERNIGHT" && {
        endDate: quote.stay.endDate,
      }),
      guestCount: quote.stay.guestCount,
      selectedExtras,
      paymentOption,
      firstName: String(data.get("firstName") ?? "").trim(),
      lastName: String(data.get("lastName") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      specialRequests:
        String(data.get("specialRequests") ?? "").trim() || undefined,
      quotedTotalAmount: quote.pricing.totalAmount,
      amount,
      externalReference,
      file,
    };
    const fingerprint = JSON.stringify({
      ...inputWithoutKey,
      file: {
        name: file.name,
        size: file.size,
        type: file.type,
        lastModified: file.lastModified,
      },
    });
    const nextAttempt = getIdempotencyAttempt(attempt, fingerprint);
    setAttempt(nextAttempt);
    setSubmitting(true);
    setError(null);
    setErrors({});
    try {
      const result = await submitBookingPaymentRequest({
        ...inputWithoutKey,
        idempotencyKey: nextAttempt.key,
      });
      setReceipt(result);
      saveBookingPaymentLookup({
        reference: result.reference,
      });
    } catch (caught: unknown) {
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
          setError(checkoutError(caught));
      } else {
        setError(checkoutError(caught));
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (receipt) return <PaymentRequestReceipt receipt={receipt} />;

  return (
    <section className="mt-5 border-t border-border-soft pt-5">
      <h3 className="text-base font-bold">Submit checkout and payment proof</h3>
      <p className="mt-1 text-sm leading-6 text-foreground-muted">
        {quote.payment.fullPaymentRequired
          ? "Pay the full quoted amount first, then submit one private proof image."
          : "Choose full payment or the available downpayment, then submit one private proof image."}
        Successful submission creates a review request, not a confirmed booking.
      </p>
      <PaymentInstructions
        accounts={paymentAccounts}
        unavailable={paymentAccountsError}
      />
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
        <CheckoutField
          name="firstName"
          label="First name"
          error={errors.firstName}
          autoComplete="given-name"
          maxLength={100}
        />
        <CheckoutField
          name="lastName"
          label="Last name"
          error={errors.lastName}
          autoComplete="family-name"
          maxLength={100}
        />
        <CheckoutField
          name="email"
          label="Email"
          error={errors.email}
          type="email"
          autoComplete="email"
          maxLength={320}
        />
        <CheckoutField
          name="phone"
          label="Phone"
          error={errors.phone}
          type="tel"
          autoComplete="tel"
        />
        {!quote.payment.fullPaymentRequired && (
          <Field label="Payment option">
            <Select
              value={paymentOption}
              disabled={submitting}
              onChange={(event) => {
                const next = event.target.value as "FULL" | "DOWNPAYMENT";
                setPaymentOption(next);
                setAmount(
                  next === "DOWNPAYMENT"
                    ? quote.payment.requiredAmount
                    : fullPaymentAmount,
                );
              }}
            >
              <option value="FULL">
                Full payment · {money(fullPaymentAmount)}
              </option>
              <option value="DOWNPAYMENT">
                Downpayment · {money(quote.payment.requiredAmount)}
                {quote.payment.downpaymentPercentage
                  ? ` (${quote.payment.downpaymentPercentage}%)`
                  : ""}
              </option>
            </Select>
          </Field>
        )}
        <Field label="Amount shown on proof" required>
          <Input
            name="amount"
            inputMode="decimal"
            pattern="(?:0|[1-9]\d{0,9})\.\d{2}"
            value={amount}
            readOnly
            required
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Required{" "}
            {paymentOption === "DOWNPAYMENT" ? "downpayment" : "full payment"}:{" "}
            {money(requiredAmount)}
          </p>
          <FieldError message={errors.amount} />
        </Field>
        <CheckoutField
          name="externalReference"
          label="Payment reference"
          error={errors.externalReference}
          maxLength={150}
        />
        <div className="sm:col-span-2">
          <Field label="Special requests">
            <textarea
              name="specialRequests"
              maxLength={2000}
              rows={3}
              className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            />
            <FieldError message={errors.specialRequests} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Field label="Private payment proof" required>
            <Input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
              onChange={(event) => selectProof(event.target.files?.[0] ?? null)}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Exactly one JPEG, PNG, or WebP image, up to 5 MB.
              {file ? ` Selected: ${file.name}` : ""}
            </p>
            <FieldError message={fileError ?? errors.file} />
          </Field>
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={submitting || !file}>
            {submitting ? "Submitting…" : "Submit for payment review"}
          </Button>
        </div>
      </form>
    </section>
  );
}

function PaymentInstructions({
  accounts,
  unavailable,
}: {
  accounts: PublicPaymentAccount[] | null;
  unavailable: boolean;
}) {
  return (
    <section className="mt-5 rounded-xl border border-border bg-background p-4">
      <h4 className="font-semibold">Payment instructions</h4>
      <p className="mt-1 text-sm leading-6 text-foreground-muted">
        Use one of the active accounts below before uploading your payment
        proof. Your payment reference is required for staff reconciliation.
      </p>
      {unavailable ? (
        <p className="mt-3 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
          Payment instructions are temporarily unavailable. If you have already
          paid, you can still submit your proof below.
        </p>
      ) : accounts === null ? (
        <p role="status" className="mt-3 text-sm text-muted-foreground">
          Loading payment instructions…
        </p>
      ) : accounts.length === 0 ? (
        <p className="mt-3 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
          No active payment accounts are currently published. If you have
          already paid, you can still submit your proof below.
        </p>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {accounts.map((account) => (
            <article
              key={account.id}
              className="rounded-lg border border-border-soft bg-surface p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h5 className="font-semibold">{account.institution}</h5>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {account.method === "BANK_TRANSFER"
                      ? "Bank transfer"
                      : "E-wallet"}
                  </p>
                </div>
                {account.qr && (
                  <Image
                    src={account.qr.url}
                    alt={`${account.institution} QR payment code`}
                    width={account.qr.width}
                    height={account.qr.height}
                    unoptimized
                    className="h-auto max-w-28 rounded-md border border-border-soft object-contain"
                  />
                )}
              </div>
              <dl className="mt-3 space-y-2 text-sm">
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground">
                    Account name
                  </dt>
                  <dd className="mt-0.5">{account.accountName}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground">
                    Account number
                  </dt>
                  <dd className="mt-0.5 font-medium tabular-nums">
                    {account.accountNumber}
                  </dd>
                </div>
              </dl>
              {account.instructions && (
                <p className="mt-3 border-t border-border-soft pt-3 text-sm leading-5 text-foreground-muted">
                  {account.instructions}
                </p>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function CheckoutField({
  name,
  label,
  error,
  required = true,
  ...input
}: {
  name: string;
  label: string;
  error?: string;
  required?: boolean;
} & Omit<ComponentProps<typeof Input>, "name" | "required">) {
  return (
    <Field label={label} required={required}>
      <Input name={name} required={required} {...input} />
      <FieldError message={error} />
    </Field>
  );
}

function PaymentRequestReceipt({
  receipt,
}: {
  receipt: BookingPaymentRequest;
}) {
  const reconciliation = receipt.status === "REQUIRES_RECONCILIATION";
  const copy = {
    PENDING_REVIEW: {
      title: "Payment request submitted",
      message:
        "Your private proof is awaiting staff review. Inventory is currently held, but no booking is confirmed yet.",
    },
    REQUIRES_RECONCILIATION: {
      title: "Submission requires reconciliation",
      message:
        "No inventory is held. Staff cannot approve this request directly; retain the reference while the submission is reviewed or rejected.",
    },
    APPROVED: {
      title: "Payment request approved",
      message:
        "This request has already been approved. Use the booking reference to continue with the reservation workflow.",
    },
    REJECTED: {
      title: "Payment request rejected",
      message:
        "This request has already been rejected and its inventory hold has been released.",
    },
  }[receipt.status];
  return (
    <section
      role="status"
      className={`mt-5 rounded-xl border p-4 ${
        reconciliation
          ? "border-destructive/25 bg-destructive-soft"
          : "border-primary/25 bg-primary-soft"
      }`}
    >
      <h3 className="font-bold">{copy.title}</h3>
      <p className="mt-2 text-sm leading-6 text-foreground-muted">
        {copy.message}
      </p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <QuoteDetail label="Request reference" value={receipt.reference} />
        <QuoteDetail
          label="Status"
          value={receipt.status.replaceAll("_", " ")}
        />
        <QuoteDetail label="Submitted amount" value={money(receipt.amount)} />
        <QuoteDetail
          label="Payment option"
          value={
            receipt.paymentOption === "DOWNPAYMENT"
              ? `Downpayment (${receipt.downpaymentPercentage}%)`
              : "Full payment"
          }
        />
        <QuoteDetail
          label="Required initial amount"
          value={money(receipt.requiredInitialAmount)}
        />
        <QuoteDetail
          label="Full booking total"
          value={money(receipt.totalAmount)}
        />
        <QuoteDetail
          label="Inventory held"
          value={receipt.inventoryHeld ? "Yes" : "No"}
        />
        {receipt.conflict && (
          <QuoteDetail
            label="Reconciliation reason"
            value={receipt.conflict.replaceAll("_", " ")}
          />
        )}
      </dl>
      <p className="mt-4 text-xs text-muted-foreground">
        Save the request reference to check its status.
      </p>
      <Link
        href="/catalog/payment-request"
        className="mt-4 inline-flex items-center rounded-[9px] border border-border bg-surface px-3 py-2 text-sm font-semibold hover:border-primary"
      >
        Check request status
      </Link>
    </section>
  );
}

function CapacityDetails({
  availability,
}: {
  availability: PublicReservationQuote["availability"];
}) {
  return (
    <div className="mt-3 space-y-1 text-xs text-muted-foreground">
      {availability.dayTourCapacity && (
        <p>
          Day-tour capacity: {availability.dayTourCapacity.remaining} of{" "}
          {availability.dayTourCapacity.limit} remaining
        </p>
      )}
      {availability.accommodationCapacity.map((capacity) => (
        <p key={capacity.accommodationTypeId}>
          {capacity.accommodationTypeName}: {capacity.availableUnits} active
          unit{capacity.availableUnits === 1 ? "" : "s"} currently available;{" "}
          {capacity.requiredUnits} required
        </p>
      ))}
    </div>
  );
}

function QuoteDetail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium">{value}</dd>
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  return message ? (
    <p className="mt-1 text-xs text-destructive">{message}</p>
  ) : null;
}
