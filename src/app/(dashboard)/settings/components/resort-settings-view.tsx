"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button, Card, Field, Input, PageHeader } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  getResortSettings,
  updateResortSettings,
} from "@/lib/settings/settings-api";
import type {
  ResortSettings,
  UpdateResortSettingsInput,
} from "@/lib/settings/types";

type Values = Record<
  | "dayTourDailyCapacity"
  | "reservationDepositPercentage"
  | "reservationPaymentWindowHours",
  string
>;

function values(settings: ResortSettings): Values {
  return {
    dayTourDailyCapacity: String(settings.dayTourDailyCapacity),
    reservationDepositPercentage: String(settings.reservationDepositPercentage),
    reservationPaymentWindowHours: String(
      settings.reservationPaymentWindowHours,
    ),
  };
}

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Resort settings could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to manage resort settings.";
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
      .map((issue) => [String(issue.path[0]), issue.message]),
  );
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
    const deposit = Number(formValues.reservationDepositPercentage);
    const windowHours = Number(formValues.reservationPaymentWindowHours);
    if (capacity !== settings.dayTourDailyCapacity)
      input.dayTourDailyCapacity = capacity;
    if (deposit !== settings.reservationDepositPercentage)
      input.reservationDepositPercentage = deposit;
    if (windowHours !== settings.reservationPaymentWindowHours)
      input.reservationPaymentWindowHours = windowHours;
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
        Manage capacity, deposit, and payment-window policies. New reservation
        policies apply only when a reservation is created.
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
          <form className="space-y-5" onSubmit={submit}>
            <div className="grid gap-4 md:grid-cols-3">
              <SettingField
                label="Daily day-tour capacity"
                help="Shared guest capacity across all pending and confirmed day tours."
                value={formValues.dayTourDailyCapacity}
                error={errors.dayTourDailyCapacity}
                min={1}
                max={10000}
                disabled={!canUpdate || saving}
                onChange={(value) => set("dayTourDailyCapacity", value)}
              />
              <SettingField
                label="Reservation deposit"
                help="Percentage required for newly created reservations."
                value={formValues.reservationDepositPercentage}
                error={errors.reservationDepositPercentage}
                min={1}
                max={100}
                suffix="%"
                disabled={!canUpdate || saving}
                onChange={(value) => set("reservationDepositPercentage", value)}
              />
              <SettingField
                label="Payment window"
                help="Hours before a new unpaid reservation expires."
                value={formValues.reservationPaymentWindowHours}
                error={errors.reservationPaymentWindowHours}
                min={1}
                max={720}
                suffix="hours"
                disabled={!canUpdate || saving}
                onChange={(value) =>
                  set("reservationPaymentWindowHours", value)
                }
              />
            </div>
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
    </div>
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
