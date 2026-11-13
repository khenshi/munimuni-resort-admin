"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui";
import { listAccommodationUnits } from "@/lib/accommodations/accommodations-api";
import { ApiRequestError } from "@/lib/api";
import {
  getReservation,
  replaceReservationAssignments,
} from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";

interface UnitOption {
  id: string;
  code: string;
  name: string;
}

function assignmentError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The physical-unit assignments could not be updated. Please try again.";
  if (error.status === 403)
    return "You do not have permission to update physical-unit assignments.";
  if (error.status === 409)
    return (
      error.message +
      " The reservation has been reloaded; review its current state before retrying."
    );
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "The reservation service is temporarily unavailable.";
  return error.message;
}

export function ReservationUnitAssignments({
  onBusyChange,
  onClose,
  onUpdated,
  open,
  reservation,
}: {
  onBusyChange?: (busy: boolean) => void;
  onClose: () => void;
  onUpdated: (reservation: StaffReservation) => void;
  open: boolean;
  reservation: StaffReservation;
}) {
  const [units, setUnits] = useState<Record<string, UnitOption[]>>({});
  const [selectedUnits, setSelectedUnits] = useState<Record<string, string[]>>(
    {},
  );
  const [unitsLoading, setUnitsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedUnits(
      Object.fromEntries(
        reservation.package.accommodationRequirements.map((requirement) => [
          requirement.accommodationTypeId,
          reservation.unitAssignments
            .filter(
              (item) =>
                item.accommodationType.id === requirement.accommodationTypeId,
            )
            .map((item) => item.unit.id),
        ]),
      ),
    );
  }, [reservation]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setUnitsLoading(true);
    setError(null);
    onBusyChange?.(true);

    void Promise.all(
      reservation.package.accommodationRequirements.map(async (requirement) => {
        const result = await listAccommodationUnits({
          accommodationTypeId: requirement.accommodationTypeId,
          status: "ACTIVE",
          page: 1,
          limit: 100,
        });
        const options: UnitOption[] = result.data.map((unit) => ({
          id: unit.id,
          code: unit.code,
          name: unit.name,
        }));
        for (const assignment of reservation.unitAssignments.filter(
          (item) =>
            item.accommodationType.id === requirement.accommodationTypeId,
        )) {
          if (!options.some((unit) => unit.id === assignment.unit.id))
            options.push({
              id: assignment.unit.id,
              code: assignment.unit.code,
              name: assignment.unit.name,
            });
        }
        return [requirement.accommodationTypeId, options] as const;
      }),
    )
      .then((entries) => {
        if (active) setUnits(Object.fromEntries(entries));
      })
      .catch((caught: unknown) => {
        if (active) setError(assignmentError(caught));
      })
      .finally(() => {
        if (active) {
          setUnitsLoading(false);
          onBusyChange?.(false);
        }
      });

    return () => {
      active = false;
      onBusyChange?.(false);
    };
  }, [onBusyChange, open, reservation]);

  function toggleUnit(typeId: string, unitId: string, limit: number) {
    setSelectedUnits((current) => {
      const selected = current[typeId] ?? [];
      if (selected.includes(unitId))
        return { ...current, [typeId]: selected.filter((id) => id !== unitId) };
      if (selected.length >= limit) return current;
      return { ...current, [typeId]: [...selected, unitId] };
    });
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (submitting || unitsLoading) return;
    setSubmitting(true);
    setError(null);
    onBusyChange?.(true);
    const assignments = reservation.package.accommodationRequirements.map(
      (item) => ({
        accommodationTypeId: item.accommodationTypeId,
        unitIds: selectedUnits[item.accommodationTypeId] ?? [],
      }),
    );
    try {
      const updated = await replaceReservationAssignments(
        reservation.id,
        assignments,
      );
      onUpdated(updated);
      onClose();
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409) {
        try {
          onUpdated(await getReservation(reservation.id));
        } catch {
          /* Preserve the conflict as the actionable error. */
        }
      }
      setError(assignmentError(caught));
    } finally {
      setSubmitting(false);
      onBusyChange?.(false);
    }
  }

  if (!open) return null;

  return (
    <form
      className="mt-4 rounded-xl bg-background p-4"
      onSubmit={(event) => {
        void save(event);
      }}
    >
      {error && (
        <p
          role="alert"
          className="mb-3 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {unitsLoading ? (
        <p
          role="status"
          className="py-6 text-center text-sm text-muted-foreground"
        >
          Loading active physical units…
        </p>
      ) : (
        <div className="space-y-4">
          {reservation.package.accommodationRequirements.map((requirement) => (
            <fieldset key={requirement.accommodationTypeId}>
              <legend className="text-sm font-semibold">
                {requirement.accommodationTypeName}{" "}
                <span className="font-normal text-muted-foreground">
                  (
                  {
                    (selectedUnits[requirement.accommodationTypeId] ?? [])
                      .length
                  }{" "}
                  of {requirement.quantity})
                </span>
              </legend>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {(units[requirement.accommodationTypeId] ?? []).map((unit) => {
                  const selected =
                    selectedUnits[requirement.accommodationTypeId] ?? [];
                  const checked = selected.includes(unit.id);
                  const full = selected.length >= requirement.quantity;
                  return (
                    <label
                      key={unit.id}
                      className="flex items-start gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={submitting || (!checked && full)}
                        onChange={() =>
                          toggleUnit(
                            requirement.accommodationTypeId,
                            unit.id,
                            requirement.quantity,
                          )
                        }
                        className="mt-0.5"
                      />
                      <span>
                        <b>{unit.code}</b>
                        <span className="block text-xs text-muted-foreground">
                          {unit.name}
                        </span>
                      </span>
                    </label>
                  );
                })}
                {(units[requirement.accommodationTypeId] ?? []).length ===
                  0 && (
                  <p className="text-sm text-muted-foreground">
                    No active units are available in this type.
                  </p>
                )}
              </div>
            </fieldset>
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        This replaces the complete assignment set. The backend performs the
        final overlap and availability check.
      </p>
      <div className="mt-4 flex justify-end gap-2">
        <Button
          variant="ghost"
          onClick={onClose}
          disabled={submitting || unitsLoading}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={submitting || unitsLoading}>
          {submitting ? "Working…" : "Save assignments"}
        </Button>
      </div>
    </form>
  );
}
