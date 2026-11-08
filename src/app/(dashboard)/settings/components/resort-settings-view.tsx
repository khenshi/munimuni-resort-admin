"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button, Card, Field, Input, PageHeader } from "@/components/ui";
import { getValidationErrorMessage, ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  getResortSettings,
  updateResortSettings,
} from "@/lib/settings/settings-api";
import type {
  ResortSettings,
  UpdateResortSettingsInput,
} from "@/lib/settings/types";
import { PaymentAccountsView } from "./payment-accounts-view";

type Values = Record<
  | "bookingChangeFee"
  | "bookingCancellationFee"
  | "bookingChangeCutoffDays"
  | "bookingCancellationCutoffDays"
  | "bookingChangePaymentWindowMinutes"
  | "reservationDownpaymentPercentage"
  | "checkoutHoldMinutes"
  | "dayTourDailyCapacity"
  | "rentalOpeningTime"
  | "rentalCutoffTime"
  | "overnightCheckInTime"
  | "overnightCheckOutTime"
  | "dayTourCheckInTime"
  | "dayTourCheckOutTime",
  string
>;

function values(settings: ResortSettings): Values {
  return {
    bookingChangeFee: settings.bookingChangeFee,
    bookingCancellationFee: settings.bookingCancellationFee,
    bookingChangeCutoffDays: String(settings.bookingChangeCutoffDays),
    bookingCancellationCutoffDays: String(
      settings.bookingCancellationCutoffDays,
    ),
    bookingChangePaymentWindowMinutes: String(
      settings.bookingChangePaymentWindowMinutes,
    ),
    reservationDownpaymentPercentage: String(
      settings.reservationDownpaymentPercentage,
    ),
    checkoutHoldMinutes: String(settings.checkoutHoldMinutes),
    dayTourDailyCapacity: String(settings.dayTourDailyCapacity),
    rentalOpeningTime: settings.rentalOpeningTime,
    rentalCutoffTime: settings.rentalCutoffTime,
    overnightCheckInTime: settings.overnightCheckInTime,
    overnightCheckOutTime: settings.overnightCheckOutTime,
    dayTourCheckInTime: settings.dayTourCheckInTime,
    dayTourCheckOutTime: settings.dayTourCheckOutTime,
  };
}

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Resort settings could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to manage resort settings.";
  if (error.status === 409)
    return `${error.message} Reload the current settings before trying again.`;
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The settings service is temporarily unavailable.";
  return error.requestId
    ? `${error.message} Request ID: ${error.requestId}`
    : error.message;
}

function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {};
  return Object.fromEntries(
    (error.body?.errors ?? [])
      .filter((issue) => typeof issue.path[0] === "string")
      .map((issue) => [
        String(issue.path[0]),
        getValidationErrorMessage(issue),
      ]),
  );
}

function sanitizeMoneyInput(value: string): string {
  const [whole = "", decimals] = value.replace(/[^\d.]/g, "").split(".");
  return decimals === undefined
    ? whole
    : `${whole}.${decimals.slice(0, 2)}`;
}

function formatMoneyInput(value: string): string {
  const sanitized = sanitizeMoneyInput(value);
  if (!sanitized) return "";
  const [whole = "", decimals = ""] = sanitized.split(".");
  const normalizedWhole = whole.replace(/^0+(?=\d)/, "") || "0";
  return `${normalizedWhole}.${decimals.padEnd(2, "0")}`;
}

export function ResortSettingsView() {
  const { user } = useAuth();
  const canUpdate = hasPermission(user, permissions.settingsUpdate);
  const [settings, setSettings] = useState<ResortSettings | null>(null);
  const [formValues, setFormValues] = useState<Values | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getResortSettings();
      setSettings(result);
      setFormValues(values(result));
    } catch (caught: unknown) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function set(key: keyof Values, value: string) {
    setFormValues((current) => (current ? { ...current, [key]: value } : null));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!settings || !formValues) return;
    const input: UpdateResortSettingsInput = {};
    const capacity = Number(formValues.dayTourDailyCapacity);
    const downpaymentPercentage = Number(
      formValues.reservationDownpaymentPercentage,
    );
    const checkoutHoldMinutes = Number(formValues.checkoutHoldMinutes);
    const bookingChangeCutoffDays = Number(formValues.bookingChangeCutoffDays);
    const bookingCancellationCutoffDays = Number(
      formValues.bookingCancellationCutoffDays,
    );
    const bookingChangePaymentWindowMinutes = Number(
      formValues.bookingChangePaymentWindowMinutes,
    );
    const bookingChangeFee = formatMoneyInput(formValues.bookingChangeFee);
    const bookingCancellationFee = formatMoneyInput(
      formValues.bookingCancellationFee,
    );
    const nextErrors: Record<string, string> = {};
    if (!moneyPattern.test(bookingChangeFee)) {
      nextErrors.bookingChangeFee =
        "Enter a non-negative amount with exactly 2 decimal places.";
    }
    if (!moneyPattern.test(bookingCancellationFee)) {
      nextErrors.bookingCancellationFee =
        "Enter a non-negative amount with exactly 2 decimal places.";
    }
    if (
      !Number.isInteger(downpaymentPercentage) ||
      downpaymentPercentage < 1 ||
      downpaymentPercentage > 99
    ) {
      nextErrors.reservationDownpaymentPercentage =
        "Enter a whole percentage from 1 to 99.";
    }
    if (
      !Number.isInteger(checkoutHoldMinutes) ||
      checkoutHoldMinutes < 1 ||
      checkoutHoldMinutes > 60
    ) {
      nextErrors.checkoutHoldMinutes =
        "Enter a whole number of minutes from 1 to 60.";
    }
    if (
      !Number.isInteger(bookingChangeCutoffDays) ||
      bookingChangeCutoffDays < 0 ||
      bookingChangeCutoffDays > 365
    ) {
      nextErrors.bookingChangeCutoffDays =
        "Enter a whole number of days from 0 to 365.";
    }
    if (
      !Number.isInteger(bookingCancellationCutoffDays) ||
      bookingCancellationCutoffDays < 0 ||
      bookingCancellationCutoffDays > 365
    ) {
      nextErrors.bookingCancellationCutoffDays =
        "Enter a whole number of days from 0 to 365.";
    }
    if (
      !Number.isInteger(bookingChangePaymentWindowMinutes) ||
      bookingChangePaymentWindowMinutes < 1 ||
      bookingChangePaymentWindowMinutes > 1440
    ) {
      nextErrors.bookingChangePaymentWindowMinutes =
        "Enter a whole number of minutes from 1 to 1,440.";
    }
    if (formValues.rentalOpeningTime >= formValues.rentalCutoffTime) {
      nextErrors.rentalCutoffTime =
        "Rental cutoff must be later than the opening time.";
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setError(null);
      setNotice(null);
      return;
    }
    if (capacity !== settings.dayTourDailyCapacity)
      input.dayTourDailyCapacity = capacity;
    if (bookingChangeFee !== settings.bookingChangeFee)
      input.bookingChangeFee = bookingChangeFee;
    if (bookingCancellationFee !== settings.bookingCancellationFee)
      input.bookingCancellationFee = bookingCancellationFee;
    if (downpaymentPercentage !== settings.reservationDownpaymentPercentage)
      input.reservationDownpaymentPercentage = downpaymentPercentage;
    if (checkoutHoldMinutes !== settings.checkoutHoldMinutes)
      input.checkoutHoldMinutes = checkoutHoldMinutes;
    if (bookingChangeCutoffDays !== settings.bookingChangeCutoffDays)
      input.bookingChangeCutoffDays = bookingChangeCutoffDays;
    if (
      bookingCancellationCutoffDays !== settings.bookingCancellationCutoffDays
    )
      input.bookingCancellationCutoffDays = bookingCancellationCutoffDays;
    if (
      bookingChangePaymentWindowMinutes !==
      settings.bookingChangePaymentWindowMinutes
    )
      input.bookingChangePaymentWindowMinutes =
        bookingChangePaymentWindowMinutes;
    const timeKeys = [
      "rentalOpeningTime",
      "rentalCutoffTime",
      "overnightCheckInTime",
      "overnightCheckOutTime",
      "dayTourCheckInTime",
      "dayTourCheckOutTime",
    ] as const;
    for (const key of timeKeys) {
      if (formValues[key] !== settings[key]) input[key] = formValues[key];
    }
    setError(null);
    setNotice(null);
    setErrors({});
    if (Object.keys(input).length === 0) {
      setError("No resort settings were changed.");
      return;
    }
    setSaving(true);
    try {
      const updated = await updateResortSettings(input);
      setSettings(updated);
      setFormValues(values(updated));
      setNotice("Resort settings updated successfully.");
    } catch (caught: unknown) {
      const nextErrors = fieldErrors(caught);
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length === 0) setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <PageHeader title="Resort settings" />
      <p className="mb-5 max-w-3xl text-sm text-muted-foreground">
        Manage Manila operating hours, saved stay schedules, day-tour capacity,
        checkout holds, and payment instructions. Changes apply to new booking
        submissions; existing reservations keep their saved schedule and payment
        history.
      </p>
      {error && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          {!settings && (
            <Button size="sm" variant="secondary" onClick={() => void load()}>
              Retry
            </Button>
          )}
        </div>
      )}
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      <Card>
        {loading ? (
          <p
            role="status"
            className="py-16 text-center text-sm text-muted-foreground"
          >
            Loading resort settings…
          </p>
        ) : settings && formValues ? (
          <form className="space-y-6" noValidate onSubmit={submit}>
            <fieldset>
              <legend className="text-sm font-semibold">Rental hours</legend>
              <p className="mt-1 text-xs text-muted-foreground">
                Equipment may be issued only within this same-day Manila
                operating window.
              </p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <TimeField
                  label="Opening time"
                  value={formValues.rentalOpeningTime}
                  error={errors.rentalOpeningTime}
                  disabled={!canUpdate || saving}
                  onChange={(value) => set("rentalOpeningTime", value)}
                />
                <TimeField
                  label="Cutoff time"
                  value={formValues.rentalCutoffTime}
                  error={errors.rentalCutoffTime}
                  disabled={!canUpdate || saving}
                  onChange={(value) => set("rentalCutoffTime", value)}
                />
              </div>
            </fieldset>
            <fieldset className="border-t border-border-soft pt-5">
              <legend className="text-sm font-semibold">
                Overnight stay schedule
              </legend>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <TimeField
                  label="Check-in time"
                  value={formValues.overnightCheckInTime}
                  error={errors.overnightCheckInTime}
                  disabled={!canUpdate || saving}
                  onChange={(value) => set("overnightCheckInTime", value)}
                />
                <TimeField
                  label="Check-out time"
                  value={formValues.overnightCheckOutTime}
                  error={errors.overnightCheckOutTime}
                  disabled={!canUpdate || saving}
                  onChange={(value) => set("overnightCheckOutTime", value)}
                />
              </div>
            </fieldset>
            <fieldset className="border-t border-border-soft pt-5">
              <legend className="text-sm font-semibold">
                Day-tour schedule and capacity
              </legend>
              <div className="mt-3 grid gap-4 md:grid-cols-3">
                <TimeField
                  label="Check-in time"
                  value={formValues.dayTourCheckInTime}
                  error={errors.dayTourCheckInTime}
                  disabled={!canUpdate || saving}
                  onChange={(value) => set("dayTourCheckInTime", value)}
                />
                <TimeField
                  label="Check-out time"
                  value={formValues.dayTourCheckOutTime}
                  error={errors.dayTourCheckOutTime}
                  disabled={!canUpdate || saving}
                  onChange={(value) => set("dayTourCheckOutTime", value)}
                />
                <SettingField
                  label="Daily day-tour capacity"
                  help="Shared guest capacity used for new day-tour submissions."
                  value={formValues.dayTourDailyCapacity}
                  error={errors.dayTourDailyCapacity}
                  min={1}
                  max={10000}
                  disabled={!canUpdate || saving}
                  onChange={(value) => set("dayTourDailyCapacity", value)}
                />
              </div>
            </fieldset>
            <fieldset className="border-t border-border-soft pt-5">
              <legend className="text-sm font-semibold">Booking policy</legend>
              <p className="mt-1 text-xs text-muted-foreground">
                These values apply to future booking requests and staff review
                of booking changes or cancellations. Cutoffs and payment windows
                are evaluated by the backend for each new preview.
              </p>
              <div className="mt-3 grid gap-4 md:grid-cols-4">
                <MoneyField
                  label="Booking change fee"
                  help="Fixed PHP fee for approved guest booking changes."
                  value={formValues.bookingChangeFee}
                  error={errors.bookingChangeFee}
                  disabled={!canUpdate || saving}
                  onChange={(value) => set("bookingChangeFee", value)}
                />
                <MoneyField
                  label="Booking cancellation fee"
                  help="Fixed PHP fee for approved guest cancellations."
                  value={formValues.bookingCancellationFee}
                  error={errors.bookingCancellationFee}
                  disabled={!canUpdate || saving}
                  onChange={(value) => set("bookingCancellationFee", value)}
                />
                <SettingField
                  label="Reservation downpayment"
                  help="Default percentage required for future reservations."
                  value={formValues.reservationDownpaymentPercentage}
                  error={errors.reservationDownpaymentPercentage}
                  min={1}
                  max={99}
                  suffix="%"
                  disabled={!canUpdate || saving}
                  onChange={(value) =>
                    set("reservationDownpaymentPercentage", value)
                  }
                />
                <SettingField
                  label="Checkout hold duration"
                  help="Payment window for new checkout holds."
                  value={formValues.checkoutHoldMinutes}
                  error={errors.checkoutHoldMinutes}
                  min={1}
                  max={60}
                  suffix="minutes"
                  disabled={!canUpdate || saving}
                  onChange={(value) => set("checkoutHoldMinutes", value)}
                />
                <SettingField
                  label="Booking change cutoff"
                  help="Days before the stay when new amendments stop accepting submissions."
                  value={formValues.bookingChangeCutoffDays}
                  error={errors.bookingChangeCutoffDays}
                  min={0}
                  max={365}
                  suffix="days"
                  disabled={!canUpdate || saving}
                  onChange={(value) => set("bookingChangeCutoffDays", value)}
                />
                <SettingField
                  label="Cancellation cutoff"
                  help="Days before the stay when new cancellations stop accepting submissions."
                  value={formValues.bookingCancellationCutoffDays}
                  error={errors.bookingCancellationCutoffDays}
                  min={0}
                  max={365}
                  suffix="days"
                  disabled={!canUpdate || saving}
                  onChange={(value) =>
                    set("bookingCancellationCutoffDays", value)
                  }
                />
                <SettingField
                  label="Booking change payment window"
                  help="Minutes allowed for a payment-gated approved amendment."
                  value={formValues.bookingChangePaymentWindowMinutes}
                  error={errors.bookingChangePaymentWindowMinutes}
                  min={1}
                  max={1440}
                  suffix="minutes"
                  disabled={!canUpdate || saving}
                  onChange={(value) =>
                    set("bookingChangePaymentWindowMinutes", value)
                  }
                />
              </div>
            </fieldset>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-4">
              <p className="text-xs text-muted-foreground">
                Last updated{" "}
                {new Intl.DateTimeFormat("en-PH", {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "Asia/Manila",
                }).format(new Date(settings.updatedAt))}
              </p>
              {canUpdate && (
                <Button type="submit" disabled={saving}>
                  {saving ? "Saving…" : "Save settings"}
                </Button>
              )}
            </div>
          </form>
        ) : null}
      </Card>
      <PaymentAccountsView />
    </div>
  );
}

const moneyPattern = /^(?:0|[1-9]\d{0,9})\.\d{2}$/;

function MoneyField({
  label,
  help,
  value,
  error,
  disabled,
  onChange,
}: {
  label: string;
  help: string;
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label} required>
      <Input
        inputMode="decimal"
        pattern={moneyPattern.source}
        value={value}
        required
        disabled={disabled}
        onChange={(event) => onChange(sanitizeMoneyInput(event.target.value))}
        onBlur={(event) => onChange(formatMoneyInput(event.target.value))}
      />
      <p className="mt-1 text-xs text-muted-foreground">{help}</p>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </Field>
  );
}

function SettingField({
  label,
  help,
  value,
  error,
  min,
  max,
  suffix,
  disabled,
  onChange,
}: {
  label: string;
  help: string;
  value: string;
  error?: string;
  min: number;
  max: number;
  suffix?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label} required>
      <div className="flex items-center gap-2">
        <Input
          type="number"
          value={value}
          min={min}
          max={max}
          step={1}
          required
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
        {suffix && (
          <span className="text-sm text-muted-foreground">{suffix}</span>
        )}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{help}</p>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </Field>
  );
}

function TimeField({
  label,
  value,
  error,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  error?: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label} required>
      <Input
        type="time"
        value={value}
        required
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
      />
      <p className="mt-1 text-xs text-muted-foreground">
        Asia/Manila · 24-hour clock
      </p>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </Field>
  );
}
