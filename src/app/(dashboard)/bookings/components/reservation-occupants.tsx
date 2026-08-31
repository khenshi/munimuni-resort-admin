"use client";

import { useState, type FormEvent } from "react";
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
  async function load() {
    setLoading(true);
    setError(null);
    try {
      setRegistration(await getReservationOccupants(reservation.id));
    } catch (caught) {
      setError(message(caught));
    } finally {
      setLoading(false);
    }
  }
  function beginEdit() {
    setValues(
      (registration?.occupants ?? []).map((item) => ({
        firstName: item.firstName,
        lastName: item.lastName,
        category: item.category,
        dateOfBirth: item.dateOfBirth ?? "",
        email: item.email ?? "",
        phone: item.phone ?? "",
      })),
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
          <h3 className="text-sm font-semibold">Reservation guest list</h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Personal occupant details load only when requested.
          </p>
        </div>
        {!registration && (
          <Button
            size="sm"
            variant="secondary"
            disabled={loading}
            onClick={() => void load()}
          >
            {loading ? "Loading…" : "View guest list"}
          </Button>
        )}
        {registration && canUpdate && !editing && (
          <Button size="sm" variant="secondary" onClick={beginEdit}>
            Edit guest list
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
          <p className="text-sm font-medium">
            {registration.registeredCount} of {registration.expectedCount}{" "}
            registered · {registration.complete ? "Complete" : "Incomplete"}
          </p>
          {registration.occupants.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              No occupants are registered.
            </p>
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
          <p className="text-xs text-muted-foreground">
            Save the complete desired list. Removing every entry clears the
            guest list.
          </p>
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
                  onClick={() =>
                    setValues((current) =>
                      current.filter((_, itemIndex) => itemIndex !== index),
                    )
                  }
                >
                  Remove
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
              disabled={values.length >= reservation.stay.guestCount}
              onClick={() => setValues((current) => [...current, blank()])}
            >
              Add guest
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
                {saving ? "Saving…" : "Replace guest list"}
              </Button>
            </div>
          </div>
        </form>
      )}
    </section>
  );
}
