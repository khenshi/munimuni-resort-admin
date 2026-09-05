"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, CircleAlert, Plus, Trash2, Users } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button, Field, Input } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  getReservationOccupants,
  replaceReservationOccupants,
} from "@/lib/guests/guests-api";
import type {
  OccupantCategory,
  OccupantRegistration,
  ReservationOccupantInput,
} from "@/lib/guests/types";
import type { StaffReservation } from "@/lib/reservations/types";

interface EditableOccupant {
  firstName: string;
  lastName: string;
  category: OccupantCategory;
  dateOfBirth: string;
  email: string;
  phone: string;
}
const blank = (): EditableOccupant => ({
  firstName: "",
  lastName: "",
  category: "ADULT",
  dateOfBirth: "",
  email: "",
  phone: "",
});
function editableOccupants(
  registration: OccupantRegistration,
): EditableOccupant[] {
  return registration.occupants.map((item) => ({
    firstName: item.firstName,
    lastName: item.lastName,
    category: item.category,
    dateOfBirth: item.dateOfBirth ?? "",
    email: item.email ?? "",
    phone: item.phone ?? "",
  }));
}
function message(error: unknown) {
  if (!(error instanceof ApiRequestError))
    return "The guest list could not be updated. Please try again.";
  if (error.status === 403)
    return "You do not have permission to perform this action.";
  if (error.status === 404) return "This reservation no longer exists.";
  return error.message;
}
function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {};
  return Object.fromEntries(
    (error.body?.errors ?? []).flatMap((issue) => {
      const [root, index, field] = issue.path;
      return root === "occupants" &&
        typeof index === "number" &&
        typeof field === "string"
        ? [[`${index}.${field}`, issue.message]]
        : [];
    }),
  );
}

export function ReservationOccupants({
  reservation,
  onReservationUpdated,
}: {
  reservation: StaffReservation;
  onReservationUpdated: (reservation: StaffReservation) => void;
}) {
  const { user } = useAuth();
  const canRead = hasPermission(user, permissions.guestsRead);
  const canUpdate = hasPermission(user, permissions.guestsUpdate);
  const [registration, setRegistration] = useState<OccupantRegistration | null>(
    null,
  );
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<EditableOccupant[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!canRead) return null;
  async function load(startEditing = false) {
    setLoading(true);
    setError(null);
    try {
      const loaded = await getReservationOccupants(reservation.id);
      setRegistration(loaded);
      if (startEditing) {
        setValues(
          loaded.occupants.length > 0 ? editableOccupants(loaded) : [blank()],
        );
        setErrors({});
        setEditing(true);
      }
    } catch (caught) {
      setError(message(caught));
    } finally {
      setLoading(false);
    }
  }
  function beginEdit() {
    setValues(
      registration?.occupants.length
        ? editableOccupants(registration)
        : [blank()],
    );
    setErrors({});
    setError(null);
    setEditing(true);
  }
  function set(index: number, key: keyof EditableOccupant, value: string) {
    setValues((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item,
      ),
    );
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setErrors({});
    const occupants: ReservationOccupantInput[] = values.map((item) => ({
      firstName: item.firstName.trim(),
      lastName: item.lastName.trim(),
      category: item.category,
      dateOfBirth: item.dateOfBirth || null,
      email: item.email.trim() || null,
      phone: item.phone.trim() || null,
    }));
    try {
      const updated = await replaceReservationOccupants(
        reservation.id,
        occupants,
      );
      setRegistration(updated);
      onReservationUpdated({
        ...reservation,
        occupantRegistration: {
          expectedCount: updated.expectedCount,
          registeredCount: updated.registeredCount,
          complete: updated.complete,
        },
      });
      setEditing(false);
    } catch (caught) {
      setError(message(caught));
      setErrors(fieldErrors(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-6 border-t border-border-soft pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <Users aria-hidden="true" size={16} className="text-primary" />
            Guest information
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Add the people staying under this booking. Personal details load
            only when requested.
          </p>
        </div>
        {!registration && (
          <Button
            size="sm"
            variant={canUpdate ? "primary" : "secondary"}
            disabled={loading}
            onClick={() => void load(canUpdate)}
          >
            {canUpdate && !loading && <Plus aria-hidden="true" size={14} />}
            {loading
              ? "Loading…"
              : canUpdate
                ? "Add guest information"
                : "View guest list"}
          </Button>
        )}
        {registration && canUpdate && !editing && (
          <Button size="sm" variant="secondary" onClick={beginEdit}>
            {registration.occupants.length ? "Edit guest list" : "Add guests"}
          </Button>
        )}
      </div>
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {registration && !editing && (
        <div className="mt-3">
          <div
            className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 ${
              registration.complete
                ? "border-primary/20 bg-primary-soft"
                : "border-border bg-background"
            }`}
          >
            {registration.complete ? (
              <CheckCircle2
                aria-hidden="true"
                size={18}
                className="shrink-0 text-primary"
              />
            ) : (
              <CircleAlert
                aria-hidden="true"
                size={18}
                className="shrink-0 text-muted-foreground"
              />
            )}
            <div className="min-w-0 flex-1">
              <div className="flex justify-between gap-3 text-sm font-medium">
                <span>
                  {registration.complete
                    ? "Guest list complete"
                    : "Guest information needed"}
                </span>
                <span className="text-muted-foreground">
                  {registration.registeredCount}/{registration.expectedCount}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-border-soft">
                <div
                  className="h-full rounded-full bg-primary transition-[width]"
                  style={{
                    width: `${Math.min(
                      (registration.registeredCount /
                        Math.max(registration.expectedCount, 1)) *
                        100,
                      100,
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>
          {registration.occupants.length === 0 ? (
            <div className="mt-3 rounded-lg border border-dashed border-border px-4 py-5 text-center">
              <p className="text-sm font-medium">No guests added yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                This booking expects {registration.expectedCount}{" "}
                {registration.expectedCount === 1 ? "guest" : "guests"}.
              </p>
              {canUpdate && (
                <Button className="mt-3" size="sm" onClick={beginEdit}>
                  <Plus aria-hidden="true" size={14} /> Add first guest
                </Button>
              )}
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {registration.occupants.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg bg-background px-3 py-2 text-sm"
                >
                  <b>
                    {item.firstName} {item.lastName}
                  </b>{" "}
                  · {item.category === "ADULT" ? "Adult" : "Minor"}
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {[item.dateOfBirth, item.email, item.phone]
                      .filter(Boolean)
                      .join(" · ") || "No additional contact details"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {registration && editing && (
        <form onSubmit={save} className="mt-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background px-3 py-2.5">
            <p className="text-sm font-medium">
              {values.length} of {registration.expectedCount} guest slots
            </p>
            <p className="text-xs text-muted-foreground">
              First and last name are required
            </p>
          </div>
          {values.map((item, index) => (
            <fieldset
              key={index}
              className="rounded-lg border border-border p-3"
            >
              <div className="mb-3 flex items-center justify-between">
                <legend className="text-sm font-semibold">
                  Guest {index + 1}
                </legend>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove guest ${index + 1}`}
                  onClick={() =>
                    setValues((current) =>
                      current.filter((_, itemIndex) => itemIndex !== index),
                    )
                  }
                >
                  <Trash2 aria-hidden="true" size={14} /> Remove
                </Button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label="First name"
                  required
                  error={errors[`${index}.firstName`]}
                >
                  <Input
                    value={item.firstName}
                    onChange={(event) =>
                      set(index, "firstName", event.target.value)
                    }
                    maxLength={100}
                    required
                  />
                </Field>
                <Field
                  label="Last name"
                  required
                  error={errors[`${index}.lastName`]}
                >
                  <Input
                    value={item.lastName}
                    onChange={(event) =>
                      set(index, "lastName", event.target.value)
                    }
                    maxLength={100}
                    required
                  />
                </Field>
                <Field
                  label="Category"
                  required
                  error={errors[`${index}.category`]}
                >
                  <select
                    value={item.category}
                    onChange={(event) =>
                      set(index, "category", event.target.value)
                    }
                    className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-sm"
                  >
                    <option value="ADULT">Adult</option>
                    <option value="MINOR">Minor</option>
                  </select>
                </Field>
                <Field
                  label="Date of birth"
                  error={errors[`${index}.dateOfBirth`]}
                >
                  <Input
                    type="date"
                    value={item.dateOfBirth}
                    onChange={(event) =>
                      set(index, "dateOfBirth", event.target.value)
                    }
                  />
                </Field>
                <Field label="Email" error={errors[`${index}.email`]}>
                  <Input
                    type="email"
                    value={item.email}
                    onChange={(event) =>
                      set(index, "email", event.target.value)
                    }
                    maxLength={320}
                  />
                </Field>
                <Field label="Phone" error={errors[`${index}.phone`]}>
                  <Input
                    value={item.phone}
                    onChange={(event) =>
                      set(index, "phone", event.target.value)
                    }
                    minLength={7}
                    maxLength={30}
                  />
                </Field>
              </div>
            </fieldset>
          ))}
          <div className="flex flex-wrap justify-between gap-2">
            <Button
              variant="secondary"
              disabled={values.length >= registration.expectedCount}
              onClick={() => setValues((current) => [...current, blank()])}
            >
              <Plus aria-hidden="true" size={15} /> Add another guest
            </Button>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                disabled={saving}
                onClick={() => setEditing(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save guest information"}
              </Button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
