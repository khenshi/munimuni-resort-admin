"use client";

import {
  voucherConflictMessage,
  isVoucherConflict,
} from "@/lib/vouchers/conflicts";
import { VoucherPricingEvidence } from "@/components/booking/voucher-pricing-evidence";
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
import { PricingBreakdownList } from "@/components/booking/pricing-breakdown";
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
import type { PublicBookingPaymentRequest } from "@/lib/booking-payments/types";
import type { BookingExtraSelection } from "@/lib/booking-extras";
import {
  createCheckoutHold,
  getCheckoutHold,
} from "@/lib/checkout-holds/checkout-holds-api";
import {
  clearCheckoutHoldReference,
  getCheckoutHoldReference,
  saveCheckoutHoldReference,
} from "@/lib/checkout-holds/checkout-hold-storage";
import type { CheckoutHold } from "@/lib/checkout-holds/types";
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
                {item.additionalGuestPrice != null && (
                  <p className="text-foreground-muted">
                    Additional guests: ₱{item.additionalGuestPrice} per guest
                    {item.type === "OVERNIGHT" ? " per night" : ""}.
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
  BOOKING_DATE_BLOCKED:
    "The selected dates are currently closed for new bookings.",
};

function formatDateOnly(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "Asia/Manila",
  }).format(new Date(`${value}T00:00:00.000Z`));
}

function previousDate(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

function reasonLabel(
  reason: PackageUnavailableReason,
  availability: PackageAvailability,
): string {
  if (reason === "BOOKING_DATE_BLOCKED" && availability.bookingDateBlock) {
    return `New bookings are closed from ${formatDateOnly(availability.bookingDateBlock.startDate)} through ${formatDateOnly(previousDate(availability.bookingDateBlock.endDate))}`;
  }
  return reasonLabels[reason];
}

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
  const conflict = voucherConflictMessage(error);
  if (conflict) return conflict;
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
  const [voucherCode, setVoucherCode] = useState("");
  const [quote, setQuote] = useState<PublicReservationQuote | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedExtras, setSelectedExtras] = useState<BookingExtraSelection[]>(
    [],
  );
  const [restoredHold, setRestoredHold] = useState<CheckoutHold | null>(null);
  const extraOptions = usePublicBookingExtras(item.type);

  useEffect(() => {
    const reference = getCheckoutHoldReference(item.id);
    if (!reference) return;
    void getCheckoutHold(reference)
      .then((hold) => {
        if (hold.status === "ACTIVE" && hold.inventoryHeld) {
          setRestoredHold(hold);
        } else {
          clearCheckoutHoldReference();
        }
      })
      .catch(() => clearCheckoutHoldReference());
  }, [item.id]);

  function changed() {
    setAvailability(null);
    setQuote(null);
    setError(null);
    setErrors({});
    setRestoredHold(null);
    clearCheckoutHoldReference();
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
            voucherCode: voucherCode.trim().toUpperCase() || undefined,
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
    <Card title="Check dates and current price">
      <p className="mb-5 text-sm leading-6 text-foreground-muted">
        Availability is checked first, then the backend calculates the current
        payment quote and any available downpayment terms. Neither step holds
        inventory or creates a booking.
      </p>
      <form className="grid gap-4 md:grid-cols-3" onSubmit={submit}>
        <Field label="Voucher code">
          <Input
            value={voucherCode}
            disabled={loading || !!restoredHold}
            onChange={(e) => {
              changed();
              setVoucherCode(e.target.value.toUpperCase());
            }}
          />
        </Field>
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
            setRestoredHold(null);
            clearCheckoutHoldReference();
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
              <li key={reason}>{reasonLabel(reason, availability)}</li>
            ))}
          </ul>
          <CapacityDetails availability={availability} />
        </div>
      )}
      {quote && !restoredHold && (
        <>
          <QuoteResult quote={quote} />
        </>
      )}
      {(quote || restoredHold) && (
        <CheckoutForm
          quote={quote}
          selectedExtras={selectedExtras}
          onQuoteInvalidated={(message) => {
            setRestoredHold(null);
            setQuote(null);
            setError(message);
          }}
          restoredHold={restoredHold}
          onHoldCreated={setRestoredHold}
          onHoldCleared={() => {
            setRestoredHold(null);
            setQuote(null);
          }}
        />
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
        Times use {quote.schedule.timezone}. This quote is advisory. Confirm
        your details below to start a timed server hold with the authoritative
        amount and inventory state.
      </p>
      <CapacityDetails availability={quote.availability} />
    </section>
  );
}

const maximumProofSize = 5 * 1024 * 1024;
const acceptedProofTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function checkoutError(error: unknown): string {
  const conflict = voucherConflictMessage(error);
  if (conflict) return conflict;
  if (!(error instanceof ApiRequestError))
    return "Checkout could not be started. Please try again.";
  if (error.status === 404)
    return "This checkout hold is no longer available. Start again with fresh availability.";
  if (error.status === 409)
    return `${error.message} Refresh availability and start a new hold.`;
  if (error.status === 429)
    return "Too many checkout attempts. Please wait before trying again.";
  if (error.status === 502 || error.status === 503)
    return "The service is temporarily unavailable. Retry the same action shortly.";
  return error.message;
}

function CheckoutForm({
  onQuoteInvalidated,
  quote,
  selectedExtras,
  restoredHold,
  onHoldCreated,
  onHoldCleared,
}: {
  onQuoteInvalidated: (message: string) => void;
  quote: PublicReservationQuote | null;
  selectedExtras: BookingExtraSelection[];
  restoredHold: CheckoutHold | null;
  onHoldCreated: (hold: CheckoutHold) => void;
  onHoldCleared: () => void;
}) {
  const fullPaymentAmount = quote
    ? (quote.payment.fullAmount ?? quote.pricing.totalAmount)
    : null;
  const [paymentOption, setPaymentOption] = useState<"FULL" | "DOWNPAYMENT">(
    restoredHold?.paymentOption ?? "FULL",
  );
  const [hold, setHold] = useState<CheckoutHold | null>(restoredHold);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [holdAttempt, setHoldAttempt] = useState<IdempotencyAttempt | null>(
    null,
  );
  const [proofAttempt, setProofAttempt] = useState<IdempotencyAttempt | null>(
    null,
  );
  const [receipt, setReceipt] = useState<PublicBookingPaymentRequest | null>(
    null,
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [startingHold, setStartingHold] = useState(false);
  const [submittingProof, setSubmittingProof] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [paymentAccounts, setPaymentAccounts] = useState<
    PublicPaymentAccount[] | null
  >(null);
  const [paymentAccountsError, setPaymentAccountsError] = useState(false);

  useEffect(() => {
    setHold(restoredHold);
    if (restoredHold) setPaymentOption(restoredHold.paymentOption);
  }, [restoredHold]);

  useEffect(() => {
    if (!hold) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hold]);

  const commitHold = useCallback(
    (next: CheckoutHold) => {
      setHold(next);
      setPaymentOption(next.paymentOption);
      onHoldCreated(next);
      if (next.status === "ACTIVE" && next.inventoryHeld) {
        saveCheckoutHoldReference({
          packageId: next.booking.package.id,
          reference: next.reference,
        });
      } else {
        clearCheckoutHoldReference();
      }
    },
    [onHoldCreated],
  );

  const refreshHold = useCallback(async () => {
    if (!hold) return null;
    const next = await getCheckoutHold(hold.reference);
    commitHold(next);
    return next;
  }, [commitHold, hold]);

  useEffect(() => {
    if (!hold) return;
    const refresh = () => {
      if (document.visibilityState === "visible")
        void refreshHold().catch(() => undefined);
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [hold, refreshHold]);

  useEffect(() => {
    const holdPackageId = hold?.booking.package.id;
    if (!holdPackageId) {
      setPaymentAccounts(null);
      setPaymentAccountsError(false);
      return;
    }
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
  }, [hold?.booking.package.id]);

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

  async function startHold(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!quote) return;
    if (quote.stay.startDate < manilaToday()) {
      setError(
        "This quote's arrival date is now in the past. Check availability and request a new quote.",
      );
      return;
    }
    const data = new FormData(event.currentTarget);
    const inputWithoutKey = {
      packageId: quote.package.id,
      startDate: quote.stay.startDate,
      ...(quote.package.type === "OVERNIGHT" && {
        endDate: quote.stay.endDate,
      }),
      guestCount: quote.stay.guestCount,
      selectedExtras,
      voucherCode: quote.pricing.voucher?.code,
      paymentOption: quote.payment.fullPaymentRequired ? "FULL" : paymentOption,
      firstName: String(data.get("firstName") ?? "").trim(),
      lastName: String(data.get("lastName") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      phone: String(data.get("phone") ?? "").trim(),
      specialRequests:
        String(data.get("specialRequests") ?? "").trim() || undefined,
    };
    const nextAttempt = getIdempotencyAttempt(
      holdAttempt,
      JSON.stringify(inputWithoutKey),
    );
    setHoldAttempt(nextAttempt);
    setStartingHold(true);
    setError(null);
    setErrors({});
    try {
      commitHold(
        await createCheckoutHold({
          ...inputWithoutKey,
          idempotencyKey: nextAttempt.key,
        }),
      );
    } catch (caught: unknown) {
      if (isVoucherConflict(caught)) {
        onQuoteInvalidated(voucherConflictMessage(caught)!);
        return;
      }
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
      setStartingHold(false);
    }
  }

  async function submitProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hold) return;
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
    setSubmittingProof(true);
    setError(null);
    setErrors({});
    try {
      const refreshed = await refreshHold();
      if (
        !refreshed ||
        refreshed.status !== "ACTIVE" ||
        !refreshed.inventoryHeld ||
        Date.parse(refreshed.expiresAt) <= Date.now()
      ) {
        setError("This payment window has expired. Start checkout again.");
        return;
      }
      const fingerprint = JSON.stringify({
        holdReference: refreshed.reference,
        amount: refreshed.requiredInitialAmount,
        externalReference,
        file: {
          name: file.name,
          size: file.size,
          type: file.type,
          lastModified: file.lastModified,
        },
      });
      const nextAttempt = getIdempotencyAttempt(proofAttempt, fingerprint);
      setProofAttempt(nextAttempt);
      const result = await submitBookingPaymentRequest({
        holdReference: refreshed.reference,
        amount: refreshed.requiredInitialAmount,
        externalReference,
        idempotencyKey: nextAttempt.key,
        file,
      });
      setReceipt(result);
      saveBookingPaymentLookup({ reference: result.reference });
      clearCheckoutHoldReference();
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
      setSubmittingProof(false);
    }
  }

  function clearHold() {
    setHold(null);
    setFile(null);
    setFileError(null);
    setErrors({});
    setError(null);
    setHoldAttempt(null);
    setProofAttempt(null);
    clearCheckoutHoldReference();
    onHoldCleared();
  }

  if (receipt)
    return (
      <>
        <PaymentRequestReceipt receipt={receipt} />
        {receipt.status === "REJECTED" && !receipt.inventoryHeld && (
          <div className="mt-4">
            <p className="mb-3 text-sm">
              This request no longer holds inventory or a voucher. Request a
              fresh quote and a new checkout hold before submitting another
              proof.
            </p>
            <Button
              onClick={() => {
                setReceipt(null);
                clearHold();
              }}
            >
              Request a fresh quote
            </Button>
          </div>
        )}
      </>
    );

  const secondsRemaining = hold
    ? Math.max(0, Math.ceil((Date.parse(hold.expiresAt) - now) / 1000))
    : 0;
  const holdUsable = Boolean(
    hold &&
    hold.status === "ACTIVE" &&
    hold.inventoryHeld &&
    secondsRemaining > 0,
  );

  return (
    <section className="mt-5 border-t border-border-soft pt-5">
      <h3 className="text-base font-bold">
        {hold
          ? "Complete payment within the hold"
          : "Start your payment window"}
      </h3>
      <p className="mt-1 text-sm leading-6 text-foreground-muted">
        {hold
          ? "Your booking details and required amount are now frozen for this payment window."
          : "Confirm your booking details to reserve the selected inventory for a short payment window."}
      </p>
      {error && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {hold && (
        <>
          <CheckoutHoldSummary
            hold={hold}
            secondsRemaining={secondsRemaining}
            onRefresh={() => {
              void refreshHold().catch((caught: unknown) =>
                setError(checkoutError(caught)),
              );
            }}
            onStartOver={clearHold}
          />
          {holdUsable && (
            <PaymentInstructions
              accounts={paymentAccounts}
              unavailable={paymentAccountsError}
            />
          )}
        </>
      )}
      <form
        className="mt-5 grid gap-4 sm:grid-cols-2"
        onSubmit={hold ? submitProof : startHold}
      >
        {!hold && (
          <>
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
            {quote && !quote.payment.fullPaymentRequired && (
              <Field label="Payment option">
                <Select
                  name="paymentOption"
                  value={paymentOption}
                  disabled={startingHold}
                  onChange={(event) =>
                    setPaymentOption(
                      event.target.value as "FULL" | "DOWNPAYMENT",
                    )
                  }
                >
                  <option value="FULL">
                    Full payment ·{" "}
                    {money(fullPaymentAmount ?? quote.pricing.totalAmount)}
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
          </>
        )}
        {!hold && (
          <div className="sm:col-span-2">
            <Button type="submit" disabled={startingHold}>
              {startingHold ? "Holding availability…" : "Start payment window"}
            </Button>
          </div>
        )}
        {hold && holdUsable && (
          <>
            <Field label="Required initial amount" required>
              <Input value={hold.requiredInitialAmount} readOnly />
              <p className="mt-1 text-xs text-muted-foreground">
                Submit exactly {money(hold.requiredInitialAmount)}.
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
              <Field label="Private payment proof" required>
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  required
                  onChange={(event) =>
                    selectProof(event.target.files?.[0] ?? null)
                  }
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Exactly one JPEG, PNG, or WebP image, up to 5 MB.
                  {file ? ` Selected: ${file.name}` : ""}
                </p>
                <FieldError message={fileError ?? errors.file} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Button type="submit" disabled={submittingProof || !file}>
                {submittingProof ? "Submitting…" : "Submit for payment review"}
              </Button>
            </div>
          </>
        )}
      </form>
    </section>
  );
}

function CheckoutHoldSummary({
  hold,
  secondsRemaining,
  onRefresh,
  onStartOver,
}: {
  hold: CheckoutHold;
  secondsRemaining: number;
  onRefresh: () => void;
  onStartOver: () => void;
}) {
  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = String(secondsRemaining % 60).padStart(2, "0");
  const usable =
    hold.status === "ACTIVE" && hold.inventoryHeld && secondsRemaining > 0;
  return (
    <section className="mt-5 rounded-xl border border-primary/25 bg-primary-soft p-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-semibold text-primary">
            {usable ? "Payment window active" : "Payment window closed"}
          </p>
          <p className="mt-1 text-sm text-foreground-muted">
            {hold.booking.contact.firstName} {hold.booking.contact.lastName} ·{" "}
            {hold.booking.stay.guestCount} guest
            {hold.booking.stay.guestCount === 1 ? "" : "s"}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {usable ? "Time remaining" : "Payment window closed"}
          </p>
          <p className="mt-1 text-xl font-bold text-primary">
            {usable ? `${minutes}:${seconds}` : "Expired"}
          </p>
        </div>
      </div>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <QuoteDetail label="Hold reference" value={hold.reference} />
        <QuoteDetail label="Package" value={hold.booking.package.name} />
        <QuoteDetail
          label="Stay dates"
          value={`${hold.booking.stay.startDate} – ${hold.booking.stay.endDate}`}
        />
        <QuoteDetail
          label="Payment option"
          value={
            hold.paymentOption === "DOWNPAYMENT"
              ? `Downpayment (${hold.downpaymentPercentage}%)`
              : "Full payment"
          }
        />
        <QuoteDetail
          label="Full booking total"
          value={money(hold.totalAmount)}
        />
        <QuoteDetail
          label="Required initial amount"
          value={money(hold.requiredInitialAmount)}
        />
        <QuoteDetail
          label="Inventory held"
          value={hold.inventoryHeld ? "Yes" : "No"}
        />
      </dl>
      <VoucherPricingEvidence pricing={hold.booking.pricing} />
      <PricingBreakdownList
        breakdown={hold.booking.pricing?.breakdown}
        title="Saved server pricing breakdown"
      />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onRefresh} disabled={!usable}>
          Refresh payment window
        </Button>
        <Button variant="ghost" onClick={onStartOver}>
          Start over
        </Button>
      </div>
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
        proof. Keep your transfer reference ready for the review.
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
  receipt: PublicBookingPaymentRequest;
}) {
  const copy = {
    PENDING_REVIEW: {
      title: "Payment request submitted",
      message: receipt.inventoryHeld
        ? "Your private proof is awaiting staff review. Inventory is currently held, but no booking is confirmed yet."
        : "Your private proof is awaiting staff review. The server reports no inventory hold; no booking is confirmed yet.",
    },
    APPROVED: {
      title: "Payment request approved",
      message:
        "This request has already been approved. Use the booking reference to continue with the reservation workflow.",
    },
    REJECTED: {
      title: "Payment request rejected",
      message:
        "This proof was rejected and did not create a payment or reservation. Start again with a fresh payment window.",
    },
  }[receipt.status];
  return (
    <section
      role="status"
      className={`mt-5 rounded-xl border p-4 ${
        receipt.status === "REJECTED"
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
        {receipt.rejectionCode && (
          <QuoteDetail
            label="Rejection reason"
            value={receipt.rejectionCode.replaceAll("_", " ")}
          />
        )}
        {receipt.rejectionReason && (
          <QuoteDetail label="Staff note" value={receipt.rejectionReason} />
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
      {availability.bookingDateBlock && (
        <p>
          Booking block:{" "}
          {formatDateOnly(availability.bookingDateBlock.startDate)}
          {" through "}
          {formatDateOnly(previousDate(availability.bookingDateBlock.endDate))}
        </p>
      )}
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
