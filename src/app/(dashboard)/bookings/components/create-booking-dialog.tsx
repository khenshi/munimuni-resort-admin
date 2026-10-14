"use client";

import Link from "next/link";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { CalendarDays, Check, Phone, Plus, UserRound } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { BookingExtrasPicker } from "@/components/booking/booking-extras-picker";
import { BookingQuoteDetails } from "@/components/booking/booking-quote-details";
import { usePublicBookingExtras } from "@/components/booking/use-public-booking-extras";
import {
  Button,
  Dialog,
  Field,
  Input,
  Select,
  StatusBadge,
} from "@/components/ui";
import {
  ApiRequestError,
  getIdempotencyAttempt,
  getValidationErrorMessage,
  type IdempotencyAttempt,
} from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { submitBookingPaymentRequest } from "@/lib/booking-payments/booking-payments-api";
import type {
  BookingPaymentMethod,
  BookingPaymentRequest,
} from "@/lib/booking-payments/types";
import type { BookingExtraSelection } from "@/lib/booking-extras";
import {
  formatPackagePrice,
  listPublicPackages,
  quotePublicReservation,
} from "@/lib/catalog/public-catalog-api";
import type {
  PublicPackage,
  PackageType,
  PublicReservationQuote,
} from "@/lib/catalog/types";
import {
  bookingFileFingerprint,
  bookingQuoteError,
  createWalkInBooking,
  manilaBookingToday,
  paymentProofError,
} from "@/lib/reservations/create-booking";
import type { StaffReservation } from "@/lib/reservations/types";
import { PackagePicker } from "./package-picker";
import { useBookingAvailability } from "./use-booking-availability";

type BookingMode = "advance" | "walk-in";
const paymentMethods: { value: BookingPaymentMethod; label: string }[] = [
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "E_WALLET", label: "E-wallet" },
  { value: "CARD", label: "Card" },
  { value: "OTHER", label: "Other" },
];
const amountLabel = (value: string) =>
  formatPackagePrice(value, "FIXED").replace(" per package", "");
const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "Asia/Manila",
  }).format(new Date(`${value}T00:00:00+08:00`));

export function CreateBookingButton({
  onCreated,
}: {
  onCreated: (booking: StaffReservation) => void;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (
    !hasPermission(user, permissions.reservationsCreate) ||
    !hasPermission(user, permissions.paymentsCreate)
  )
    return null;
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden="true" />
        Create booking
      </Button>
      {open && (
        <CreateBookingDialog
          onClose={() => setOpen(false)}
          onCreated={(booking) => {
            setOpen(false);
            onCreated(booking);
          }}
        />
      )}
    </>
  );
}

export function CreateBookingDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (booking: StaffReservation) => void;
}) {
  const { user } = useAuth();
  const canCreate =
    hasPermission(user, permissions.reservationsCreate) &&
    hasPermission(user, permissions.paymentsCreate);
  const formId = useId();
  const [mode, setMode] = useState<BookingMode>("advance");
  const [packages, setPackages] = useState<PublicPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogRetry, setCatalogRetry] = useState(0);
  const [packageId, setPackageId] = useState("");
  const [packageType, setPackageType] = useState<PackageType | "">("");
  const [selectedExtras, setSelectedExtras] = useState<BookingExtraSelection[]>(
    [],
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [guestCount, setGuestCount] = useState("1");
  const [quote, setQuote] = useState<PublicReservationQuote | null>(null);
  const [guest, setGuest] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    specialRequests: "",
    externalReference: "",
  });
  const [method, setMethod] = useState<BookingPaymentMethod>("BANK_TRANSFER");
  const [paymentOption, setPaymentOption] = useState<"FULL" | "DOWNPAYMENT">(
    "FULL",
  );
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorReference, setErrorReference] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const attempt = useRef<IdempotencyAttempt | null>(null);
  const [receipt, setReceipt] = useState<BookingPaymentRequest | null>(null);
  const [availabilityRetry, setAvailabilityRetry] = useState(0);
  const extraOptions = usePublicBookingExtras(packageType);
  const [selectedQuote, setSelectedQuote] = useState<{
    key: string;
    quote?: PublicReservationQuote;
    error?: unknown;
  } | null>(null);
  const candidates = useMemo(
    () => packages.filter((item) => item.type === packageType),
    [packages, packageType],
  );
  const arrival = mode === "walk-in" ? manilaBookingToday() : startDate;
  const validCriteria =
    !!packageType &&
    /^\d{4}-\d{2}-\d{2}$/.test(arrival) &&
    arrival >= manilaBookingToday() &&
    Number.isInteger(Number(guestCount)) &&
    Number(guestCount) >= 1 &&
    Number(guestCount) <= 1000 &&
    (packageType === "DAY_TOUR" ||
      (/^\d{4}-\d{2}-\d{2}$/.test(endDate) && endDate > arrival));
  const availabilityInput =
    validCriteria && !loading && !catalogError && canCreate && !quote
      ? {
          startDate: arrival,
          ...(packageType === "OVERNIGHT" && { endDate }),
          guestCount: Number(guestCount),
        }
      : null;
  const availability = useBookingAvailability(
    candidates,
    availabilityInput,
    availabilityRetry,
  );
  const item = availability.items.find((entry) => entry.id === packageId);
  const selectionKey =
    item && availabilityInput && !availability.pending && !availability.error
      ? JSON.stringify({
          packageId,
          ...availabilityInput,
          selectedExtras,
          availabilityRetry,
        })
      : "";
  const readyQuote =
    selectionKey && selectedQuote?.key === selectionKey
      ? selectedQuote.quote
      : undefined;
  const selectionError =
    selectionKey && selectedQuote?.key === selectionKey
      ? selectedQuote.error
      : undefined;
  const pricingPending = !!selectionKey && selectedQuote?.key !== selectionKey;
  const selectionRequest = useRef<
    | (NonNullable<typeof availabilityInput> & {
        selectedExtras: BookingExtraSelection[];
      })
    | null
  >(null);
  selectionRequest.current = availabilityInput
    ? { ...availabilityInput, selectedExtras }
    : null;
  useEffect(() => {
    if (!selectionKey || !selectionRequest.current) return;
    const controller = new AbortController();
    void quotePublicReservation(
      { packageId, ...selectionRequest.current },
      controller.signal,
    )
      .then((result) => {
        if (controller.signal.aborted) return;
        if (result.availability.available)
          setSelectedQuote({ key: selectionKey, quote: result });
        else
          setSelectedQuote({
            key: selectionKey,
            error: new ApiRequestError({
              status: 409,
              message:
                "This package is no longer available. Choose another package.",
            }),
          });
      })
      .catch((caught: unknown) => {
        if (!controller.signal.aborted)
          setSelectedQuote({ key: selectionKey, error: caught });
      });
    return () => controller.abort();
  }, [selectionKey, packageId]);
  function resetSelection() {
    setPackageId("");
    setSelectedQuote(null);
    setError(null);
    setErrors({});
    setErrorReference(null);
  }

  const paymentAmount = quote
    ? mode === "advance" && paymentOption === "DOWNPAYMENT"
      ? quote.payment.requiredAmount
      : quote.pricing.totalAmount
    : "";

  useEffect(() => {
    let alive = true;
    async function load() {
      setLoading(true);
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
        if (alive) setLoading(false);
      }
    }
    void load();
    return () => {
      alive = false;
    };
  }, [catalogRetry]);

  const close = useCallback(() => {
    if (!busyRef.current) onClose();
  }, [onClose]);
  function setGuestField(key: keyof typeof guest, value: string) {
    setGuest((current) => ({ ...current, [key]: value }));
  }
  function handleError(caught: unknown, mutation = false) {
    setErrorReference(
      caught instanceof ApiRequestError ? caught.requestId : null,
    );
    if (caught instanceof ApiRequestError) {
      setErrors(
        Object.fromEntries(
          (caught.body?.errors ?? []).map((issue) => [
            String(issue.path[0]),
            getValidationErrorMessage(issue),
          ]),
        ),
      );
      if (mutation && caught.status === 409) {
        setQuote(null);
        resetSelection();
        setAvailabilityRetry((value) => value + 1);
        setError(
          "Price or availability changed. Check the booking again before collecting or resubmitting payment.",
        );
      } else
        setError(
          mutation && (caught.status === 0 || caught.status >= 500)
            ? "The result could not be confirmed. Retry the same details to recover it safely."
            : mutation
              ? caught.message
              : bookingQuoteError(caught),
        );
    } else
      setError(
        mutation
          ? "The booking could not be submitted. Try again."
          : bookingQuoteError(caught),
      );
  }

  function checkBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      busyRef.current ||
      !canCreate ||
      !readyQuote ||
      availability.pending ||
      pricingPending
    )
      return;
    setError(null);
    setErrorReference(null);
    setErrors({});
    setQuote(readyQuote);
    setPaymentOption("FULL");
  }

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || !quote || !canCreate || receipt) return;
    setError(null);
    setErrors({});
    if (fileError) return;
    if (mode === "advance" && !file) {
      setFileError("Add the guest’s payment proof.");
      return;
    }
    if (
      (mode === "advance" || method !== "CASH") &&
      !guest.externalReference.trim()
    ) {
      setErrors({ externalReference: "Enter the payment reference." });
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const input = {
        packageId: quote.package.id,
        startDate: quote.stay.startDate,
        ...(quote.package.type === "OVERNIGHT" && {
          endDate: quote.stay.endDate,
        }),
        guestCount: quote.stay.guestCount,
        selectedExtras,
        firstName: guest.firstName.trim(),
        lastName: guest.lastName.trim(),
        email: guest.email.trim().toLowerCase(),
        phone: guest.phone.trim(),
        specialRequests: guest.specialRequests.trim() || undefined,
        quotedTotalAmount: quote.pricing.totalAmount,
        amount: paymentAmount,
        externalReference: guest.externalReference.trim(),
      };
      const fingerprint = JSON.stringify({
        actorId: user?.id,
        mode,
        ...input,
        ...(mode === "walk-in" && { method }),
        ...(mode === "advance" && { paymentOption }),
        file: await bookingFileFingerprint(file),
      });
      const previous = attempt.current;
      // An identical uncertain retry remains valid across Manila midnight.
      if (
        previous?.fingerprint !== fingerprint &&
        (quote.stay.startDate < manilaBookingToday() ||
          (mode === "walk-in" && quote.stay.startDate !== manilaBookingToday()))
      ) {
        setQuote(null);
        resetSelection();
        setAvailabilityRetry((value) => value + 1);
        setError("The arrival date changed. Check the booking again.");
        return;
      }
      const next = getIdempotencyAttempt(previous, fingerprint);
      attempt.current = next;
      if (mode === "walk-in") {
        const booking = await createWalkInBooking({
          ...input,
          method,
          externalReference: input.externalReference || undefined,
          idempotencyKey: next.key,
          ...(file && { file }),
        });
        onCreated(booking);
      } else {
        const result = await submitBookingPaymentRequest({
          ...input,
          paymentOption,
          idempotencyKey: next.key,
          file: file!,
        });
        setReceipt(result);
      }
    } catch (caught) {
      handleError(caught, true);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const footer = receipt ? (
    <div className="flex flex-wrap justify-end gap-2">
      {hasPermission(user, permissions.paymentsReview) && (
        <Link
          href="/payments?view=booking-requests"
          className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-primary"
          onClick={close}
        >
          Review payments
        </Link>
      )}
      <Button onClick={close}>Done</Button>
    </div>
  ) : (
    <div className="flex items-center justify-between gap-3">
      <Button
        variant="secondary"
        onClick={() => {
          if (quote) {
            setQuote(null);
            resetSelection();
            setAvailabilityRetry((value) => value + 1);
            setError(null);
            setErrors({});
          } else close();
        }}
        disabled={busy}
      >
        {quote ? "Back" : "Cancel"}
      </Button>
      <Button
        type="submit"
        form={formId}
        loading={
          busy ||
          (!quote && (loading || availability.pending || pricingPending))
        }
        disabled={
          !canCreate ||
          loading ||
          !!catalogError ||
          (!quote && (!readyQuote || availability.pending || pricingPending))
        }
      >
        {quote
          ? mode === "walk-in"
            ? "Create paid booking"
            : "Submit for approval"
          : "Continue"}
      </Button>
    </div>
  );

  return (
    <Dialog
      title={receipt ? "Payment request submitted" : "Create booking"}
      size="lg"
      onClose={close}
      footer={footer}
    >
      {receipt ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3">
            <Check
              aria-hidden="true"
              className="mt-0.5 text-success"
              size={20}
            />
            <div>
              <p className="font-semibold">{receipt.reference}</p>
              <StatusBadge
                tone={
                  receipt.status === "REQUIRES_RECONCILIATION"
                    ? "warning"
                    : "neutral"
                }
              >
                {receipt.status === "REQUIRES_RECONCILIATION"
                  ? "Needs reconciliation"
                  : receipt.status === "APPROVED"
                    ? "Approved"
                    : receipt.status === "REJECTED"
                      ? "Rejected"
                      : "Awaiting approval"}
              </StatusBadge>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            {receipt.status === "REQUIRES_RECONCILIATION"
              ? "Payment was received for review, but price, amount, or availability needs resolving. No booking has been created."
              : receipt.status === "APPROVED"
                ? `Booking ${receipt.bookingReference ?? ""} has been created.`
                : receipt.status === "REJECTED"
                  ? "This payment request was rejected. Review it in Payments before submitting another request."
                  : "The booking will appear in Reservations after payment approval."}
          </p>
          <div className="rounded-xl border border-border bg-background p-4 text-sm">
            <p className="font-semibold">{receipt.booking.package.name}</p>
            <p className="mt-1 text-muted-foreground">
              {receipt.booking.contact.firstName}{" "}
              {receipt.booking.contact.lastName} ·{" "}
              {receipt.booking.stay.guestCount}{" "}
              {receipt.booking.stay.guestCount === 1 ? "guest" : "guests"}
            </p>
          </div>
        </div>
      ) : (
        <>
          <ol
            aria-label="Booking steps"
            className="mb-5 flex gap-4 border-b border-border pb-4 text-sm"
          >
            {["Booking", "Guest & payment"].map((label, index) => (
              <li
                key={label}
                aria-current={(quote ? 1 : 0) === index ? "step" : undefined}
                className={`flex items-center gap-2 ${(quote ? 1 : 0) === index ? "font-semibold text-primary" : "text-muted-foreground"}`}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-background text-xs">
                  {index + 1}
                </span>
                {label}
              </li>
            ))}
          </ol>
          {error && (
            <p
              role="alert"
              className="mb-4 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
            >
              {error}
              {errorReference && (
                <span className="mt-1 block break-all text-xs">
                  Reference: {errorReference}
                </span>
              )}
            </p>
          )}
          {!canCreate && (
            <p role="alert" className="mb-4 text-sm text-destructive">
              You do not have permission to create bookings and record payments.
            </p>
          )}
          {!quote ? (
            <form id={formId} onSubmit={checkBooking} className="space-y-5">
              <fieldset disabled={busy || !canCreate} className="space-y-5">
                <div
                  role="group"
                  aria-label="Booking type"
                  className="grid gap-3 sm:grid-cols-2"
                >
                  {(["advance", "walk-in"] as const).map((value) => (
                    <button
                      type="button"
                      key={value}
                      aria-pressed={mode === value}
                      onClick={() => {
                        setMode(value);
                        resetSelection();
                        setQuote(null);
                        setError(null);
                        setErrors({});
                        setSelectedExtras([]);
                        setStartDate(manilaBookingToday());
                        setMethod(
                          value === "walk-in" ? "CASH" : "BANK_TRANSFER",
                        );
                        setFile(null);
                        setFileError(null);
                      }}
                      className={`rounded-xl border p-4 text-left focus-visible:outline-2 focus-visible:outline-primary ${mode === value ? "border-primary bg-primary-soft" : "border-border bg-surface"}`}
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        {value === "advance" ? (
                          <Phone aria-hidden="true" size={16} />
                        ) : (
                          <UserRound aria-hidden="true" size={16} />
                        )}
                        {value === "advance"
                          ? "Phone / advance booking"
                          : "Walk-in today"}
                      </span>
                      <span className="mt-1.5 block text-xs text-muted-foreground">
                        {value === "advance"
                          ? "Payment proof · approval required"
                          : "Full payment · confirmed immediately"}
                      </span>
                    </button>
                  ))}
                </div>
                <div
                  role="group"
                  aria-label="Stay type"
                  className="grid grid-cols-2 gap-2"
                >
                  {(["DAY_TOUR", "OVERNIGHT"] as const).map((type) => (
                    <Button
                      key={type}
                      variant={
                        packageType === type ? "soft-primary" : "secondary"
                      }
                      aria-pressed={packageType === type}
                      onClick={() => {
                        resetSelection();
                        setPackageType(type);
                        setSelectedExtras([]);
                      }}
                      className="justify-center"
                    >
                      {type === "DAY_TOUR" ? "Day tour" : "Overnight"}
                    </Button>
                  ))}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Arrival" required error={errors.startDate}>
                    <Input
                      disabled={!packageType || loading || !!catalogError}
                      type="date"
                      required
                      min={manilaBookingToday()}
                      value={
                        mode === "walk-in" ? manilaBookingToday() : startDate
                      }
                      readOnly={mode === "walk-in"}
                      onChange={(event) => {
                        resetSelection();
                        setStartDate(event.target.value);
                      }}
                    />
                  </Field>
                  {packageType === "OVERNIGHT" && (
                    <Field label="Departure" required error={errors.endDate}>
                      <Input
                        type="date"
                        required
                        min={startDate}
                        value={endDate}
                        onChange={(event) => {
                          resetSelection();
                          setEndDate(event.target.value);
                        }}
                      />
                    </Field>
                  )}
                  <Field label="Guests" required error={errors.guestCount}>
                    <Input
                      type="number"
                      required
                      min={1}
                      max={1000}
                      step={1}
                      value={guestCount}
                      onChange={(event) => {
                        resetSelection();
                        setGuestCount(event.target.value);
                      }}
                    />
                  </Field>
                </div>
                {packageType && (
                  <BookingExtrasPicker
                    extras={extraOptions.extras}
                    selected={selectedExtras}
                    loading={extraOptions.loading}
                    error={extraOptions.error}
                    disabled={busy || !canCreate || loading}
                    onRetry={extraOptions.retry}
                    onChange={setSelectedExtras}
                  />
                )}
                <section
                  aria-label="Available packages"
                  className="space-y-3"
                  aria-busy={loading || availability.pending || pricingPending}
                >
                  {loading ? (
                    <p role="status" className="text-sm text-muted-foreground">
                      Loading packages…
                    </p>
                  ) : catalogError ? (
                    <div>
                      <p role="alert" className="text-sm text-destructive">
                        {catalogError}
                      </p>
                      <Button
                        variant="secondary"
                        onClick={() => setCatalogRetry((value) => value + 1)}
                      >
                        Retry
                      </Button>
                    </div>
                  ) : !validCriteria ? (
                    <p className="text-sm text-muted-foreground">
                      Choose the stay type, dates and guest count to see
                      available packages.
                    </p>
                  ) : availability.pending ? (
                    <p role="status" className="text-sm text-muted-foreground">
                      Finding available packages…
                    </p>
                  ) : availability.error ? (
                    <div>
                      <p role="alert" className="text-sm text-destructive">
                        {bookingQuoteError(availability.error)}
                        {availability.error instanceof ApiRequestError &&
                          availability.error.requestId && (
                            <span className="mt-1 block text-xs">
                              Reference: {availability.error.requestId}
                            </span>
                          )}
                      </p>
                      <Button
                        variant="secondary"
                        onClick={() => {
                          resetSelection();
                          setAvailabilityRetry((value) => value + 1);
                        }}
                      >
                        Retry availability
                      </Button>
                    </div>
                  ) : availability.items.length === 0 ? (
                    <p
                      role="status"
                      className="rounded-lg border border-border bg-background px-4 py-5 text-sm text-muted-foreground"
                    >
                      No available{" "}
                      {packageType === "DAY_TOUR" ? "day tour" : "overnight"}{" "}
                      packages for these dates and guests.
                    </p>
                  ) : (
                    <>
                      <p className="text-xs text-muted-foreground">
                        {availability.items.length} available{" "}
                        {availability.items.length === 1
                          ? "package"
                          : "packages"}
                      </p>
                      <PackagePicker
                        autoOpen
                        packages={availability.items}
                        value={packageId}
                        onChange={setPackageId}
                        disabled={busy || !canCreate || pricingPending}
                        error={errors.packageId}
                      />
                      {pricingPending && (
                        <p
                          role="status"
                          className="text-sm text-muted-foreground"
                        >
                          Getting the booking total…
                        </p>
                      )}
                      {readyQuote && (
                        <p className="text-sm font-semibold">
                          Booking total:{" "}
                          {amountLabel(readyQuote.pricing.totalAmount)}
                        </p>
                      )}
                      {selectionError && (
                        <div>
                          <p role="alert" className="text-sm text-destructive">
                            {selectionError instanceof ApiRequestError &&
                            selectionError.message ===
                              "This package is no longer available. Choose another package."
                              ? "This package is no longer available. Refresh the available packages."
                              : bookingQuoteError(selectionError)}
                          </p>
                          <Button
                            variant="secondary"
                            onClick={() => {
                              resetSelection();
                              setAvailabilityRetry((value) => value + 1);
                            }}
                          >
                            Refresh packages
                          </Button>
                        </div>
                      )}
                    </>
                  )}
                </section>
              </fieldset>
            </form>
          ) : (
            <form id={formId} onSubmit={submitBooking} className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-background p-4">
                <div>
                  <p className="text-sm font-semibold">{quote.package.name}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <CalendarDays
                      aria-hidden="true"
                      size={14}
                      className="shrink-0"
                    />
                    <span>
                      {dateLabel(quote.stay.startDate)}
                      {quote.package.type === "OVERNIGHT" &&
                        ` → ${dateLabel(quote.stay.endDate)}`}{" "}
                      · {quote.stay.guestCount}{" "}
                      {quote.stay.guestCount === 1 ? "guest" : "guests"}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Booking total</p>
                  <p className="text-lg font-semibold tabular-nums">
                    {amountLabel(quote.pricing.totalAmount)}
                  </p>
                </div>
              </div>
              <BookingQuoteDetails quote={quote} />
              <fieldset disabled={busy || !canCreate} className="space-y-5">
                <legend className="mb-3 text-sm font-semibold">
                  Main guest
                </legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="First name" required error={errors.firstName}>
                    <Input
                      required
                      maxLength={100}
                      value={guest.firstName}
                      onChange={(event) =>
                        setGuestField("firstName", event.target.value)
                      }
                    />
                  </Field>
                  <Field label="Last name" required error={errors.lastName}>
                    <Input
                      required
                      maxLength={100}
                      value={guest.lastName}
                      onChange={(event) =>
                        setGuestField("lastName", event.target.value)
                      }
                    />
                  </Field>
                  <Field label="Phone" required error={errors.phone}>
                    <Input
                      type="tel"
                      required
                      minLength={7}
                      maxLength={30}
                      autoComplete="tel"
                      value={guest.phone}
                      onChange={(event) =>
                        setGuestField("phone", event.target.value)
                      }
                    />
                  </Field>
                  <Field
                    label={mode === "walk-in" ? "Email (optional)" : "Email"}
                    required={mode === "advance"}
                    error={errors.email}
                  >
                    <Input
                      type="email"
                      required={mode === "advance"}
                      maxLength={320}
                      autoComplete="email"
                      value={guest.email}
                      onChange={(event) =>
                        setGuestField("email", event.target.value)
                      }
                    />
                  </Field>
                </div>
                <Field label="Special requests" error={errors.specialRequests}>
                  <textarea
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm focus-visible:outline-primary"
                    rows={2}
                    maxLength={2000}
                    value={guest.specialRequests}
                    onChange={(event) =>
                      setGuestField("specialRequests", event.target.value)
                    }
                  />
                </Field>
                <div className="border-t border-border pt-4">
                  <h3 className="mb-3 text-sm font-semibold">
                    Payment received
                  </h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {mode === "advance" &&
                      !quote.payment.fullPaymentRequired && (
                        <Field label="Payment option">
                          <Select
                            value={paymentOption}
                            onChange={(event) =>
                              setPaymentOption(
                                event.target.value as "FULL" | "DOWNPAYMENT",
                              )
                            }
                          >
                            <option value="FULL">Full payment</option>
                            <option value="DOWNPAYMENT">Downpayment</option>
                          </Select>
                        </Field>
                      )}
                    <Field label="Amount">
                      <Input readOnly value={amountLabel(paymentAmount)} />
                    </Field>
                    {mode === "walk-in" && (
                      <Field label="Method" required error={errors.method}>
                        <Select
                          value={method}
                          onChange={(event) => {
                            setMethod(
                              event.target.value as BookingPaymentMethod,
                            );
                            if (
                              mode === "walk-in" &&
                              event.target.value === "CASH"
                            ) {
                              setFile(null);
                              setFileError(null);
                            }
                          }}
                        >
                          {paymentMethods.map((entry) => (
                            <option key={entry.value} value={entry.value}>
                              {entry.label}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    )}
                    <Field
                      label="Payment reference"
                      required={mode === "advance" || method !== "CASH"}
                      error={errors.externalReference}
                    >
                      <Input
                        required={mode === "advance" || method !== "CASH"}
                        maxLength={150}
                        value={guest.externalReference}
                        onChange={(event) =>
                          setGuestField("externalReference", event.target.value)
                        }
                      />
                    </Field>
                    {(mode === "advance" || method !== "CASH") && (
                      <Field
                        label={
                          mode === "advance"
                            ? "Payment proof"
                            : "Payment screenshot (optional)"
                        }
                        required={mode === "advance"}
                        error={fileError ?? errors.file}
                      >
                        <Input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          required={mode === "advance" && !file}
                          onChange={(event) => {
                            const selected = event.target.files?.[0] ?? null;
                            const issue = paymentProofError(selected);
                            setFileError(issue);
                            setFile(issue ? null : selected);
                          }}
                        />
                        <span className="mt-1 block text-xs font-normal text-muted-foreground">
                          JPEG, PNG or WebP · up to 5 MB
                        </span>
                        {file && (
                          <span
                            className="mt-1 block truncate text-xs font-normal text-foreground"
                            title={file.name}
                          >
                            Selected: {file.name}
                          </span>
                        )}
                      </Field>
                    )}
                  </div>
                  <p className="mt-4 text-xs text-muted-foreground">
                    {mode === "walk-in"
                      ? "Record only verified payment. Register guests and check them in after creating the booking."
                      : "Payment approval creates the booking. Submit only after receiving the guest’s payment."}
                  </p>
                </div>
              </fieldset>
            </form>
          )}
        </>
      )}
    </Dialog>
  );
}
