"use client";

import {
  isVoucherConflict,
  voucherConflictMessage,
} from "@/lib/vouchers/conflicts";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { CalendarDays, Phone, Plus, UserRound } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { BookingExtrasPicker } from "@/components/booking/booking-extras-picker";
import { BookingQuoteDetails } from "@/components/booking/booking-quote-details";
import { usePublicBookingExtras } from "@/components/booking/use-public-booking-extras";
import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import {
  ApiRequestError,
  getIdempotencyAttempt,
  getValidationErrorMessage,
  type IdempotencyAttempt,
} from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import type { BookingExtraSelection } from "@/lib/booking-extras";
import {
  completeStaffCheckoutHold,
  createStaffCheckoutHold,
  getStaffCheckoutHold,
} from "@/lib/checkout-holds/staff-checkout-holds-api";
import type { StaffCheckoutHold } from "@/lib/checkout-holds/staff-checkout-holds-types";
import type { PaymentMethod } from "@/lib/payments/types";
import { listActiveStaffPaymentAccounts } from "@/lib/payment-accounts/payment-accounts-api";
import type { StaffPaymentAccount } from "@/lib/payment-accounts/types";
import {
  formatMoneyInput,
  paymentRuleErrors,
  usesPaymentAccount,
} from "@/lib/payments/payment-rules";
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
  mainGuestErrors,
  normalizeBookingPhone,
} from "@/lib/reservations/create-booking";
import type { StaffReservation } from "@/lib/reservations/types";
import { PackagePicker } from "./package-picker";
import { useBookingAvailability } from "./use-booking-availability";

type BookingMode = "advance" | "walk-in";
type BookingStep = "booking" | "guest" | "payment";
type BookingPresentation = "modal" | "inline";
const paymentMethods: { value: PaymentMethod; label: string }[] = [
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
const nextCalendarDate = (value: string) => {
  const date = new Date(value + "T00:00:00Z");
  if (Number.isNaN(date.getTime())) return value;
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
};
const formatHoldTime = (milliseconds: number) => {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
};

export function CreateBookingButton({
  onCreated,
  label = "Create booking",
  initialMode = "advance",
  fixedMode,
  initialOpen = false,
}: {
  onCreated: (booking: StaffReservation) => void;
  label?: string;
  initialMode?: BookingMode;
  fixedMode?: BookingMode;
  initialOpen?: boolean;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(initialOpen);
  if (
    !hasPermission(user, permissions.reservationsCreate) ||
    !hasPermission(user, permissions.paymentsCreate)
  )
    return null;
  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus size={16} aria-hidden="true" />
        {label}
      </Button>
      {open && (
        <CreateBookingDialog
          initialMode={initialMode}
          fixedMode={fixedMode}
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
  initialMode = "advance",
  fixedMode,
  presentation = "modal",
}: {
  onClose: () => void;
  onCreated: (booking: StaffReservation) => void;
  initialMode?: BookingMode;
  fixedMode?: BookingMode;
  presentation?: BookingPresentation;
}) {
  const { user } = useAuth();
  const canCreate =
    hasPermission(user, permissions.reservationsCreate) &&
    hasPermission(user, permissions.paymentsCreate);
  const formId = useId();
  const [mode, setMode] = useState<BookingMode>(fixedMode ?? initialMode);
  const [step, setStep] = useState<BookingStep>("booking");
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
  const [voucherCode, setVoucherCode] = useState("");
  const [quote, setQuote] = useState<PublicReservationQuote | null>(null);
  const [guest, setGuest] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    specialRequests: "",
    externalReference: "",
  });
  const [method, setMethod] = useState<PaymentMethod>(
    (fixedMode ?? initialMode) === "walk-in" ? "CASH" : "BANK_TRANSFER",
  );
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
  const holdAttempt = useRef<IdempotencyAttempt | null>(null);
  const completionAttempt = useRef<IdempotencyAttempt | null>(null);
  const [staffHold, setStaffHold] = useState<StaffCheckoutHold | null>(null);
  const [paymentAccounts, setPaymentAccounts] = useState<StaffPaymentAccount[]>(
    [],
  );
  const [paymentAccountId, setPaymentAccountId] = useState("");
  const [paymentAccountsError, setPaymentAccountsError] = useState<
    string | null
  >(null);
  const [holdNow, setHoldNow] = useState(() => Date.now());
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
  const departureError =
    packageType === "OVERNIGHT" &&
    /^\d{4}-\d{2}-\d{2}$/.test(arrival) &&
    /^\d{4}-\d{2}-\d{2}$/.test(endDate) &&
    endDate <= arrival
      ? endDate < arrival
        ? "Departure date cannot be before arrival date."
        : "Departure date must be after the arrival date."
      : errors.endDate;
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
          voucherCode: voucherCode.trim().toUpperCase() || undefined,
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
        voucherCode?: string;
      })
    | null
  >(null);
  selectionRequest.current = availabilityInput
    ? {
        ...availabilityInput,
        selectedExtras,
        voucherCode: voucherCode.trim().toUpperCase() || undefined,
      }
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

  function clearStaffHold() {
    setStaffHold(null);
    setPaymentAccounts([]);
    setPaymentAccountId("");
    holdAttempt.current = null;
    completionAttempt.current = null;
  }

  const holdRemaining = staffHold
    ? Math.max(0, Date.parse(staffHold.expiresAt) - holdNow)
    : 0;
  const holdExpired = !!staffHold && holdRemaining === 0;

  useEffect(() => {
    if (mode !== "advance" || step !== "payment" || !staffHold) return;
    setHoldNow(Date.now());
    const timer = window.setInterval(() => setHoldNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [mode, staffHold, step]);

  useEffect(() => {
    if (!holdExpired || error) return;
    setError("The payment window expired. Start the payment step again.");
  }, [error, holdExpired]);

  useEffect(() => {
    if (mode !== "advance" || step !== "payment" || !staffHold) return;
    const refresh = () => {
      void getStaffCheckoutHold(staffHold.reference)
        .then((next) => {
          setStaffHold(next);
          setHoldNow(Date.now());
        })
        .catch((caught: unknown) => {
          if (caught instanceof ApiRequestError && caught.status === 410) {
            setError(
              "The payment window expired. Start the payment step again.",
            );
          }
        });
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [mode, staffHold, step]);

  const paymentAmount = quote
    ? mode === "advance"
      ? (staffHold?.requiredInitialAmount ?? "")
      : quote.pricing.totalAmount
    : "";
  const normalizedPaymentAmount = formatMoneyInput(paymentAmount);
  const selectedPaymentAccount = paymentAccounts.find(
    (account) => account.id === paymentAccountId,
  );
  const matchingPaymentAccounts = useMemo(
    () =>
      paymentAccounts.filter(
        (account) => account.isActive && account.method === method,
      ),
    [method, paymentAccounts],
  );

  useEffect(() => {
    if (!usesPaymentAccount(method)) setPaymentAccountId("");
    else if (
      !matchingPaymentAccounts.some(
        (account) => account.id === paymentAccountId,
      )
    )
      setPaymentAccountId(matchingPaymentAccounts[0]?.id ?? "");
  }, [method, paymentAccountId, matchingPaymentAccounts]);

  useEffect(() => {
    if (step !== "guest" || !canCreate) return;
    let alive = true;
    void listActiveStaffPaymentAccounts()
      .then((accounts) => {
        if (!alive) return;
        setPaymentAccounts(accounts);
        setPaymentAccountsError(null);
      })
      .catch((caught: unknown) => {
        if (!alive) return;
        setPaymentAccounts([]);
        setPaymentAccountsError(
          caught instanceof ApiRequestError
            ? caught.message
            : "Payment accounts could not be loaded. Try again.",
        );
      });
    return () => {
      alive = false;
    };
  }, [canCreate, step]);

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
    setErrors((current) => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }
  function changePaymentMethod(next: PaymentMethod) {
    setMethod(next);
    setPaymentAccountId("");
    setErrors((current) => {
      const nextErrors = { ...current };
      delete nextErrors.paymentAccountId;
      delete nextErrors.externalReference;
      delete nextErrors.file;
      return nextErrors;
    });
    if (next === "CASH") {
      setGuestField("externalReference", "");
      setFile(null);
      setFileError(null);
    }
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
          voucherConflictMessage(caught, true) ??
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

  async function checkBooking(event: FormEvent<HTMLFormElement>) {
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
    busyRef.current = true;
    setBusy(true);
    try {
      let checkedQuote = readyQuote;
      if (mode === "advance") {
        const result = await quotePublicReservation(
          {
            packageId,
            ...availabilityInput!,
            selectedExtras,
            voucherCode: voucherCode.trim().toUpperCase() || undefined,
          },
          undefined,
        );
        if (!result.availability.available) {
          throw new ApiRequestError({
            status: 409,
            message:
              "This package is no longer available. Choose another package.",
          });
        }
        checkedQuote = result;
      }
      setQuote(checkedQuote);
      setPaymentOption("FULL");
      setStep("guest");
    } catch (caught) {
      handleError(caught);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function bookingInput(currentQuote: PublicReservationQuote) {
    return {
      packageId: currentQuote.package.id,
      startDate: currentQuote.stay.startDate,
      ...(currentQuote.package.type === "OVERNIGHT" && {
        endDate: currentQuote.stay.endDate,
      }),
      guestCount: currentQuote.stay.guestCount,
      selectedExtras,
      voucherCode: voucherCode.trim().toUpperCase() || undefined,
      firstName: guest.firstName.trim(),
      lastName: guest.lastName.trim(),
      email: guest.email.trim().toLowerCase(),
      phone: guest.phone.trim(),
      specialRequests: guest.specialRequests.trim() || undefined,
    };
  }

  async function startAdvancePayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || !quote || !canCreate || mode !== "advance") return;
    setError(null);
    setErrorReference(null);
    setErrors({});
    const guestErrors = mainGuestErrors(guest, mode === "advance");
    if (Object.keys(guestErrors).length) {
      setErrors(guestErrors);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      const input = bookingInput(quote);
      const fingerprint = JSON.stringify({
        actorId: user?.id,
        ...input,
        paymentOption,
      });
      const next = getIdempotencyAttempt(holdAttempt.current, fingerprint);
      holdAttempt.current = next;
      const hold = await createStaffCheckoutHold({
        ...input,
        paymentOption,
        idempotencyKey: next.key,
      });
      setStaffHold(hold);
      setQuote((current) =>
        current
          ? {
              ...current,
              pricing: { ...current.pricing, ...hold.booking.pricing },
              extras: hold.booking.extras,
            }
          : current,
      );
      setHoldNow(Date.now());
      setStep("payment");
    } catch (caught) {
      handleStaffError(caught, "start");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function submitBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      busyRef.current ||
      !quote ||
      !canCreate ||
      (mode === "advance" && (step !== "payment" || !staffHold))
    )
      return;
    setError(null);
    setErrors({});
    const guestErrors = mainGuestErrors(guest, mode === "advance");
    if (Object.keys(guestErrors).length) {
      setErrors(guestErrors);
      return;
    }
    if (fileError) return;
    if (mode === "advance" && method !== "CASH" && !file) {
      setFileError("Add the guest’s payment proof.");
      return;
    }
    const paymentErrors = paymentRuleErrors({
      method,
      paymentAccountId,
      externalReference: guest.externalReference,
      proofRequired: mode === "advance",
      hasProof: !!file,
    });
    if (Object.keys(paymentErrors).length) {
      setErrors(paymentErrors);
      if (paymentErrors.file) setFileError(paymentErrors.file);
      return;
    }
    busyRef.current = true;
    setBusy(true);
    try {
      if (mode === "advance" && holdExpired) {
        setError("The payment window expired. Start the payment step again.");
        return;
      }
      const input = {
        ...bookingInput(quote),
        quotedTotalAmount: quote.pricing.totalAmount,
        amount: normalizedPaymentAmount,
        method,
        ...(usesPaymentAccount(method) && { paymentAccountId }),
        ...(method !== "CASH" && {
          externalReference: guest.externalReference.trim(),
        }),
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
          idempotencyKey: next.key,
          ...(file && { file }),
        });
        onCreated(booking);
      } else {
        const proofFingerprint = JSON.stringify({
          actorId: user?.id,
          holdReference: staffHold!.reference,
          amount: formatMoneyInput(staffHold!.requiredInitialAmount),
          method,
          ...(usesPaymentAccount(method) && { paymentAccountId }),
          ...(method !== "CASH" && {
            externalReference: guest.externalReference.trim(),
          }),
          file: await bookingFileFingerprint(file),
        });
        const proofNext = getIdempotencyAttempt(
          completionAttempt.current,
          proofFingerprint,
        );
        completionAttempt.current = proofNext;
        const result = await completeStaffCheckoutHold({
          reference: staffHold!.reference,
          amount: formatMoneyInput(staffHold!.requiredInitialAmount),
          method,
          ...(usesPaymentAccount(method) && { paymentAccountId }),
          ...(method !== "CASH" && {
            externalReference: guest.externalReference.trim(),
          }),
          idempotencyKey: proofNext.key,
          ...(file && { file }),
        });
        onCreated(result.reservation);
      }
    } catch (caught) {
      handleStaffError(caught, mode === "advance" ? "complete" : "walk-in");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function handleStaffError(
    caught: unknown,
    phase: "start" | "complete" | "walk-in",
  ) {
    setErrorReference(
      caught instanceof ApiRequestError ? caught.requestId : null,
    );
    if (caught instanceof ApiRequestError) {
      const paymentAccountConflict =
        caught.status === 409 &&
        /(account|payment method|bank transfer|e-wallet)/i.test(caught.message);
      setErrors(
        Object.fromEntries(
          (caught.body?.errors ?? []).map((issue) => [
            String(issue.path[0]),
            getValidationErrorMessage(issue),
          ]),
        ),
      );
      if (phase === "complete" && caught.status === 410) {
        clearStaffHold();
        setStep("guest");
        setError("The payment window expired. Start the payment step again.");
      } else if (
        (phase === "start" ||
          (phase === "walk-in" && !paymentAccountConflict) ||
          isVoucherConflict(caught)) &&
        caught.status === 409
      ) {
        if (isVoucherConflict(caught)) clearStaffHold();
        setQuote(null);
        resetSelection();
        setStep("booking");
        setAvailabilityRetry((value) => value + 1);
        setError(
          voucherConflictMessage(caught, true) ??
            (phase === "start"
              ? "Price or availability changed. Check the booking again before starting payment."
              : "Price or availability changed. Check the booking again before submitting."),
        );
      } else {
        setError(
          caught.status === 0 || caught.status >= 500
            ? "The result could not be confirmed. Retry the same details to recover it safely."
            : caught.message,
        );
      }
    } else {
      setError(
        phase === "start"
          ? "The payment step could not be started. Try again."
          : "The booking could not be submitted. Try again.",
      );
    }
  }

  const footer = (
    <div className="flex items-center justify-between gap-3">
      {(!fixedMode || step !== "booking") && (
        <Button
          variant="secondary"
          onClick={() => {
            if (step === "payment") {
              close();
            } else if (step === "guest") {
              setQuote(null);
              resetSelection();
              setAvailabilityRetry((value) => value + 1);
              setError(null);
              setErrors({});
              setStep("booking");
            } else {
              close();
            }
          }}
          disabled={busy}
        >
          {step === "booking" || step === "payment" ? "Cancel" : "Back"}
        </Button>
      )}
      {step === "payment" && holdExpired ? (
        <Button
          onClick={() => {
            clearStaffHold();
            setStep("guest");
            setError(null);
            setErrors({});
          }}
          disabled={busy}
        >
          Restart payment
        </Button>
      ) : (
        <Button
          type="submit"
          form={formId}
          loading={
            busy ||
            (step === "booking" &&
              (loading || availability.pending || pricingPending))
          }
          disabled={
            !canCreate ||
            (step === "booking" &&
              (loading ||
                !!catalogError ||
                !readyQuote ||
                availability.pending ||
                pricingPending)) ||
            (step === "payment" && holdExpired)
          }
        >
          {step === "booking"
            ? "Continue"
            : mode === "advance" && step === "guest"
              ? "Continue to payment"
              : mode === "walk-in"
                ? "Create paid booking"
                : "Create confirmed booking"}
        </Button>
      )}
    </div>
  );

  const content = (
    <>
        <ol
          aria-label="Booking steps"
          className="mb-5 flex gap-4 border-b border-border pb-4 text-sm"
        >
          {(mode === "advance"
            ? ["Booking", "Guest", "Payment"]
            : ["Booking", "Guest & payment"]
          ).map((label, index) => {
            const activeIndex =
              step === "booking" ? 0 : step === "guest" ? 1 : 2;
            return (
              <li
                key={label}
                aria-current={activeIndex === index ? "step" : undefined}
                className={`flex items-center gap-2 ${activeIndex === index ? "font-semibold text-primary" : "text-muted-foreground"}`}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-background text-xs">
                  {index + 1}
                </span>
                {label}
              </li>
            );
          })}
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
        {step === "booking" ? (
          <form id={formId} onSubmit={checkBooking} className="space-y-5">
            <fieldset disabled={busy || !canCreate} className="space-y-5">
              {!fixedMode && (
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
                      setStep("booking");
                      clearStaffHold();
                      resetSelection();
                      setQuote(null);
                      setError(null);
                      setErrors({});
                      setSelectedExtras([]);
                      setStartDate(manilaBookingToday());
                      changePaymentMethod(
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
                        ? "Payment proof · auto-confirmed"
                        : "Full payment · confirmed immediately"}
                    </span>
                  </button>
                ))}
                </div>
              )}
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
                  <Field label="Departure" required error={departureError}>
                    <Input
                      type="date"
                      required
                      min={arrival ? nextCalendarDate(arrival) : undefined}
                      aria-invalid={!!departureError}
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
              <Field label="Voucher code">
                <Input
                  value={voucherCode}
                  disabled={busy}
                  onChange={(event) => {
                    setVoucherCode(event.target.value.toUpperCase());
                  }}
                />
              </Field>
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
                    Choose the stay type, dates and guest count to see available
                    packages.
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
                      {availability.items.length === 1 ? "package" : "packages"}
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
        ) : quote ? (
          <form
            id={formId}
            onSubmit={
              mode === "advance" && step === "guest"
                ? startAdvancePayment
                : submitBooking
            }
            className="space-y-5"
          >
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
            {step === "guest" && (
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
                    <div className="relative">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[13.5px] font-medium text-foreground-muted"
                      >
                        +63
                      </span>
                      <Input
                        type="tel"
                        inputMode="numeric"
                        required
                        minLength={10}
                        maxLength={10}
                        pattern="[1-9][0-9]{9}"
                        autoComplete="tel-national"
                        className="pl-13"
                        placeholder="9171234567"
                        aria-describedby={`${formId}-phone-help`}
                        aria-invalid={Boolean(errors.phone)}
                        value={
                          guest.phone.startsWith("+63")
                            ? guest.phone.slice(3)
                            : guest.phone
                        }
                        onChange={(event) =>
                          setGuestField(
                            "phone",
                            normalizeBookingPhone(event.target.value),
                          )
                        }
                        onPaste={(event) => {
                          event.preventDefault();
                          setGuestField(
                            "phone",
                            normalizeBookingPhone(
                              event.clipboardData.getData("text"),
                            ),
                          );
                        }}
                      />
                    </div>
                    <span
                      id={`${formId}-phone-help`}
                      className="mt-1.5 block text-xs font-normal text-muted-foreground"
                    >
                      10 digits, without the leading 0
                    </span>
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
                {mode === "advance" ? (
                  <div className="border-t border-border pt-4">
                    <h3 className="mb-3 text-sm font-semibold">
                      Payment terms
                    </h3>
                    {quote.payment.fullPaymentRequired ? (
                      <p className="text-sm text-muted-foreground">
                        Full payment is required for this package.
                      </p>
                    ) : (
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
                    <p className="mt-3 text-xs text-muted-foreground">
                      Continue to payment to reserve the selected package and
                      resources for a limited time.
                    </p>
                  </div>
                ) : (
                  <div className="border-t border-border pt-4">
                    <h3 className="mb-3 text-sm font-semibold">
                      Payment received
                    </h3>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Amount">
                        <Input readOnly value={amountLabel(paymentAmount)} />
                      </Field>
                      <Field label="Method" required error={errors.method}>
                        <Select
                          value={method}
                          onChange={(event) =>
                            changePaymentMethod(
                              event.target.value as PaymentMethod,
                            )
                          }
                        >
                          {paymentMethods.map((entry) => (
                            <option key={entry.value} value={entry.value}>
                              {entry.label}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      {usesPaymentAccount(method) && (
                        <Field
                          label="Payment account"
                          required
                          error={errors.paymentAccountId}
                        >
                          <Select
                            required
                            value={paymentAccountId}
                            onChange={(event) =>
                              setPaymentAccountId(event.target.value)
                            }
                          >
                            <option value="">
                              {paymentAccountsError
                                ? "Accounts unavailable"
                                : "Choose an account"}
                            </option>
                            {matchingPaymentAccounts.map((account) => (
                              <option key={account.id} value={account.id}>
                                {account.institution} · {account.accountName} ·{" "}
                                {account.accountNumber}
                              </option>
                            ))}
                          </Select>
                          {paymentAccountsError && (
                            <span className="mt-1 block text-xs text-destructive">
                              {paymentAccountsError}
                            </span>
                          )}
                        </Field>
                      )}
                      <Field
                        label="Payment reference"
                        required={method !== "CASH"}
                        error={errors.externalReference}
                      >
                        <Input
                          required={method !== "CASH"}
                          maxLength={150}
                          value={guest.externalReference}
                          onChange={(event) =>
                            setGuestField(
                              "externalReference",
                              event.target.value,
                            )
                          }
                        />
                      </Field>
                      {method !== "CASH" && (
                        <Field
                          label="Payment screenshot (optional)"
                          error={fileError ?? errors.file}
                        >
                          <Input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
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
                      Record only verified payment. Register guests and check
                      them in after creating the booking.
                    </p>
                  </div>
                )}
              </fieldset>
            )}
            {mode === "advance" && step === "payment" && (
              <fieldset disabled={busy || !canCreate} className="space-y-5">
                <div
                  className={`rounded-xl border p-4 ${holdExpired ? "border-destructive bg-destructive-soft" : "border-primary bg-primary-soft"}`}
                  role="status"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-sm font-semibold">
                      {holdExpired
                        ? "Payment window expired"
                        : "Payment window"}
                    </p>
                    <p className="text-2xl font-semibold tabular-nums">
                      {formatHoldTime(holdRemaining)}
                    </p>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    The selected package and resources are held until the timer
                    ends. Non-cash payments require a reference and proof. Cash
                    does not require an account, reference, or proof.
                  </p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Amount">
                    <Input readOnly value={amountLabel(paymentAmount)} />
                  </Field>
                  <Field label="Method" required error={errors.method}>
                    <Select
                      value={method}
                      onChange={(event) =>
                        changePaymentMethod(event.target.value as PaymentMethod)
                      }
                    >
                      {paymentMethods.map((entry) => (
                        <option key={entry.value} value={entry.value}>
                          {entry.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  {usesPaymentAccount(method) && (
                    <Field
                      label="Receiving account"
                      required
                      error={errors.paymentAccountId}
                    >
                      <Select
                        required
                        value={paymentAccountId}
                        onChange={(event) =>
                          setPaymentAccountId(event.target.value)
                        }
                      >
                        <option value="">Choose an account</option>
                        {matchingPaymentAccounts.map((account) => (
                          <option key={account.id} value={account.id}>
                            {account.institution} · {account.accountName} ·{" "}
                            {account.method === "BANK_TRANSFER"
                              ? "Bank transfer"
                              : "E-wallet"}
                          </option>
                        ))}
                      </Select>
                    </Field>
                  )}
                  {usesPaymentAccount(method) && selectedPaymentAccount && (
                    <div className="rounded-lg border border-border bg-background px-3 py-2 text-sm sm:col-span-2">
                      <p className="font-semibold">
                        {selectedPaymentAccount.institution} ·{" "}
                        {selectedPaymentAccount.accountName}
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        {selectedPaymentAccount.accountNumber} ·{" "}
                        {selectedPaymentAccount.method === "BANK_TRANSFER"
                          ? "Bank transfer"
                          : "E-wallet"}
                      </p>
                      {selectedPaymentAccount.instructions && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {selectedPaymentAccount.instructions}
                        </p>
                      )}
                    </div>
                  )}
                  <Field
                    label="Payment reference"
                    required={method !== "CASH"}
                    error={errors.externalReference}
                  >
                    <Input
                      required={method !== "CASH"}
                      maxLength={150}
                      value={guest.externalReference}
                      onChange={(event) =>
                        setGuestField("externalReference", event.target.value)
                      }
                    />
                  </Field>
                  {method !== "CASH" && (
                    <Field
                      label="Payment proof"
                      required
                      error={fileError ?? errors.file}
                    >
                      <Input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        required={!file}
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
                <p className="text-xs text-muted-foreground">
                  The booking is confirmed immediately after this payment is
                  submitted. Bank transfers and e-wallets use the selected
                  matching payment account.
                </p>
              </fieldset>
            )}
          </form>
        ) : null}
    </>
  );

  if (presentation === "inline") {
    return (
      <div className="space-y-5 p-1 sm:p-2">
        <header className="border-b border-border pb-4">
          <h2 className="text-lg font-semibold">Create a walk-in booking</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Record a fully paid reservation for a guest arriving today.
          </p>
        </header>
        {content}
        <footer className="border-t border-border pt-4">{footer}</footer>
      </div>
    );
  }

  return (
    <Dialog title="Create booking" size="lg" onClose={close} footer={footer}>
      {content}
    </Dialog>
  );
}
