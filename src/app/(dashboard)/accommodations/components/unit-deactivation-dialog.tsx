"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Button,
  Dialog,
  Field,
  StatusBadge,
  statusTone,
} from "@/components/ui";
import { notifyUnitDeactivated } from "@/lib/accommodations/unit-deactivation-refresh";
import { ApiRequestError } from "@/lib/api";
import {
  deactivateUnit,
  deactivationBlockers,
  getDeactivationPreview,
  type DeactivationPreview,
} from "@/lib/accommodations/unit-deactivation";

const bookingDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  // Preview dates are calendar dates, not timestamps. Keep them independent
  // of the browser timezone so the saved stay dates never shift.
  timeZone: "UTC",
});

function bookingDates(startDate: string, endDate: string): string {
  const start = new Date(`${startDate}T00:00:00Z`);
  const end = new Date(`${endDate}T00:00:00Z`);
  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    start > end
  )
    return `${startDate} to ${endDate}`;
  return bookingDateFormatter.formatRange(start, end);
}

function bookingStatus(status: string): string {
  if (status === "PENDING_REVIEW") return "Awaiting Payment Review";
  const words = status.toLowerCase().replaceAll("_", " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function UnitDeactivationDialog({
  unitId,
  onClose,
  onSaved,
}: {
  unitId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [preview, setPreview] = useState<DeactivationPreview | null>(null);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [approved, setApproved] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [failedIds, setFailedIds] = useState<string[]>([]);
  const busy = useRef(false);
  const previewRequest = useRef(0);
  const load = useCallback(async () => {
    const request = ++previewRequest.current;
    setLoading(true);
    setPreview(null);
    setSelected({});
    setApproved(false);
    try {
      const result = await getDeactivationPreview(unitId);
      if (request === previewRequest.current) setPreview(result);
    } catch (e) {
      if (request === previewRequest.current)
        setError(
          e instanceof Error ? e.message : "Preview could not be loaded.",
        );
    } finally {
      if (request === previewRequest.current) setLoading(false);
    }
  }, [unitId]);
  useEffect(() => {
    void load();
  }, [load]);
  const rows = preview
    ? [...preview.affectedReservations, ...preview.validPaymentRequestHolds]
    : [];
  const blocked =
    !preview ||
    !preview.canDeactivate ||
    preview.hasCheckedInOccupant ||
    Boolean(preview.catalogBlocker) ||
    preview.unresolvedAssignmentIds.length > 0 ||
    rows.some((r) => r.blocker);
  async function submit() {
    if (
      busy.current ||
      loading ||
      blocked ||
      !approved ||
      !reason.trim() ||
      reason.trim().length > 1000 ||
      !preview ||
      rows.some((r) => !selected[r.assignmentId])
    )
      return;
    busy.current = true;
    setSaving(true);
    setError(null);
    setFailedIds([]);
    try {
      await deactivateUnit(unitId, {
        previewToken: preview.previewToken,
        reason: reason.trim(),
        replacements: rows.map((r) => ({
          assignmentId: r.assignmentId,
          replacementUnitId: selected[r.assignmentId],
        })),
      });
      notifyUnitDeactivated();
      onSaved();
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Deactivation could not be saved.";
      setError(
        (e instanceof ApiRequestError && e.body?.code
          ? `${e.body.code}: `
          : "") +
          message +
          (e instanceof ApiRequestError && e.requestId
            ? ` (Request ${e.requestId})`
            : ""),
      );
      setFailedIds(
        e instanceof ApiRequestError ? (e.body?.assignmentIds ?? []) : [],
      );
      // A failed confirmation may have raced with another booking. Always reload,
      // clear choices and require renewed approval; never retry automatically.
      await load();
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return (
    <Dialog
      title="Review unit deactivation"
      size={rows.length ? "lg" : "default"}
      onClose={() => {
        if (!busy.current) onClose();
      }}
    >
      {error && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {error} Review the refreshed preview before trying again.
        </p>
      )}
      {loading ? (
        <p role="status">Loading deactivation preview...</p>
      ) : (
        preview && (
          <div className="space-y-4 text-sm">
            <p>
              Mark{" "}
              <strong>
                {preview.unit.code} - {preview.unit.name}
              </strong>{" "}
              as Inactive?
            </p>
            {preview.hasCheckedInOccupant && (
              <p role="alert">{deactivationBlockers.CHECKED_IN}</p>
            )}
            {preview.catalogBlocker && (
              <p role="alert">
                {preview.catalogBlocker} Keep the minimum active units required
                by the accommodation type and packages.
              </p>
            )}
            {preview.unresolvedAssignmentIds.length > 0 && (
              <p role="alert">
                Some assignments cannot be reassigned:{" "}
                {preview.unresolvedAssignmentIds.join(", ")}. Manual
                intervention is required.
              </p>
            )}
            {!preview.canDeactivate && (
              <p role="alert">
                Deactivation is blocked. Resolve the issues below through the
                existing booking or inventory workflows, then refresh.
              </p>
            )}
            {rows.length === 0 ? (
              <p>No affected reservations or pending bookings.</p>
            ) : (
              <p>
                Review each affected booking. Suggested replacements form one
                compatible plan; availability is checked again when you confirm.
              </p>
            )}
            {rows.map((row) => (
              <section
                key={row.assignmentId}
                className="space-y-2 rounded-lg border border-border p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">
                    {row.kind === "PAYMENT_REQUEST"
                      ? "Pending Booking"
                      : "Reservation"}
                  </h3>
                  <StatusBadge
                    tone={
                      row.status === "PENDING_REVIEW"
                        ? "warning"
                        : statusTone(row.status)
                    }
                  >
                    {bookingStatus(row.status)}
                  </StatusBadge>
                </div>
                <p className="text-foreground-muted">
                  {bookingDates(row.startDate, row.endDate)} {"\u00b7"} Required
                  capacity: {row.requiredCapacity}{" "}
                  {row.requiredCapacity === 1 ? "guest" : "guests"}
                </p>
                <p className="leading-6 text-muted-foreground">
                  {row.kind === "PAYMENT_REQUEST"
                    ? `This pending booking currently holds ${preview.unit.name}.`
                    : `This reservation is assigned to ${preview.unit.name}.`}{" "}
                  Select another unit to preserve this booking before
                  deactivation.
                </p>
                <p className="text-xs text-muted-foreground">
                  Reference:{" "}
                  {row.bookingReference ??
                    row.paymentRequestReference ??
                    "Unresolved assignment"}
                </p>
                {failedIds.includes(row.assignmentId) && (
                  <p role="alert" className="text-destructive">
                    This assignment could not be changed. Review it again.
                  </p>
                )}
                {row.blocker ? (
                  <p role="alert" className="text-destructive">
                    {deactivationBlockers[row.blocker]}
                  </p>
                ) : row.suggestedReplacement ? (
                  <Field label="Replacement physical unit" required>
                    <select
                      aria-label={`Replacement physical unit for ${row.kind === "PAYMENT_REQUEST" ? "pending booking" : "reservation"} ${row.bookingReference ?? row.paymentRequestReference ?? row.assignmentId}`}
                      className="w-full rounded-lg border border-border bg-surface p-2"
                      disabled={saving}
                      value={selected[row.assignmentId] ?? ""}
                      onChange={(e) => {
                        setSelected((s) => ({
                          ...s,
                          [row.assignmentId]: e.target.value,
                        }));
                        setApproved(false);
                      }}
                    >
                      <option value="">Review and select a replacement</option>
                      <option value={row.suggestedReplacement.id}>
                        {row.suggestedReplacement.code} -{" "}
                        {row.suggestedReplacement.name} (suggested)
                      </option>
                    </select>
                  </Field>
                ) : (
                  <p role="alert">
                    No suggested replacement. Refresh or resolve this booking
                    manually.
                  </p>
                )}
              </section>
            ))}
            {!blocked && (
              <Field label="Deactivation reason" required>
                <textarea
                  aria-label="Deactivation reason"
                  className="w-full rounded-lg border border-border bg-surface p-2"
                  value={reason}
                  maxLength={1000}
                  required
                  disabled={saving}
                  onChange={(event) => {
                    setReason(event.target.value);
                    setApproved(false);
                  }}
                />
              </Field>
            )}
            {!blocked && (
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={approved}
                  disabled={saving}
                  onChange={(e) => setApproved(e.target.checked)}
                />
                {rows.length
                  ? "I approve the selected reassignments and confirm deactivation."
                  : "I confirm deactivation."}
              </label>
            )}
          </div>
        )
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={saving} onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="secondary"
          disabled={loading || saving}
          onClick={() => {
            setError(null);
            setFailedIds([]);
            void load();
          }}
        >
          Refresh preview
        </Button>
        <Button
          disabled={
            loading ||
            saving ||
            blocked ||
            !approved ||
            !reason.trim() ||
            reason.trim().length > 1000 ||
            rows.some((r) => !selected[r.assignmentId])
          }
          onClick={() => void submit()}
        >
          {saving ? "Deactivating..." : "Confirm deactivation"}
        </Button>
      </div>
    </Dialog>
  );
}
