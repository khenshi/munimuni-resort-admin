"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button, Dialog, Field } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { reviewLeave } from "@/lib/hris";
import { listLeaveConflictingDuties } from "@/lib/hris/leave-review";
import {
  hrisErrorMessage,
  hrisFieldErrors,
  isHrisConcurrencyConflict,
} from "@/lib/hris/error-messages";
import type { HrisDuty, HrisLeave, StaffProfile } from "@/lib/hris";

const dateTime = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila",
  dateStyle: "medium",
  timeStyle: "short",
});

function failureMessage(error: unknown, fallback: string): string {
  return hrisErrorMessage(error, fallback, "leave request");
}

function shouldRefreshDuties(error: unknown): boolean {
  return (
    isHrisConcurrencyConflict(error) ||
    (error instanceof ApiRequestError && error.status === 409)
  );
}

export function LeaveReviewDialog({
  leave,
  staff,
  decision,
  onClose,
  onReviewed,
  onConflict,
}: {
  leave: HrisLeave;
  staff: StaffProfile | undefined;
  decision: "APPROVED" | "REJECTED";
  onClose: () => void;
  onReviewed: () => void;
  onConflict: () => Promise<void>;
}) {
  const approving = decision === "APPROVED";
  const formId = useId();
  const [reason, setReason] = useState("");
  const [releaseDuties, setReleaseDuties] = useState(false);
  const [duties, setDuties] = useState<HrisDuty[]>([]);
  const [loading, setLoading] = useState(approving);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [retry, setRetry] = useState(0);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const close = useCallback(() => {
    if (!savingRef.current) onClose();
  }, [onClose]);

  useEffect(() => {
    if (!approving) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    setReleaseDuties(false);
    void listLeaveConflictingDuties(leave).then(
      (result) => {
        if (cancelled) return;
        setDuties(result);
        setLoading(false);
      },
      (failure: unknown) => {
        if (cancelled) return;
        setLoadError(
          failureMessage(
            failure,
            "Published duties could not be loaded. Try again before approving.",
          ),
        );
        setLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [approving, leave, retry]);

  const attendanceBlocked = duties.some(
    (duty) => duty.attendance && duty.attendance.outcome !== "EXCUSED",
  );
  const disabled =
    saving ||
    !reason.trim() ||
    (approving &&
      (loading ||
        Boolean(loadError) ||
        attendanceBlocked ||
        (duties.length > 0 && !releaseDuties)));

  async function submit() {
    if (savingRef.current || disabled) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      await reviewLeave(leave.id, {
        decision,
        reason: reason.trim(),
        ...(approving ? { releaseDuties } : {}),
      });
      onReviewed();
      onClose();
    } catch (failure) {
      setFieldErrors(hrisFieldErrors(failure));
      setError(
        failureMessage(
          failure,
          "The leave request could not be reviewed. Please try again.",
        ),
      );
      if (shouldRefreshDuties(failure)) {
        setReleaseDuties(false);
        if (approving) setLoading(true);
        await onConflict();
        setRetry((value) => value + 1);
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog
      title={approving ? "Approve leave request" : "Reject leave request"}
      onClose={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={saving} onClick={close}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            loading={saving}
            disabled={disabled}
          >
            {approving ? "Approve leave" : "Reject leave"}
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        className="space-y-5 [&>label]:text-sm"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="rounded-lg border border-border-soft bg-background p-3 text-sm">
          <p className="font-semibold">
            {staff
              ? `${staff.firstName} ${staff.lastName} · ${staff.employeeNumber}`
              : leave.staffId}
          </p>
          <p className="mt-1 text-foreground-soft">
            {leave.leaveTypeName} · {leave.from} – {leave.to}
          </p>
          <p className="mt-2 whitespace-pre-wrap break-words text-foreground-soft">
            {leave.reason}
          </p>
        </div>
        {approving && (
          <section
            aria-label="Conflicting published duties"
            className="space-y-3"
          >
            {loading ? (
              <p role="status" className="text-sm text-muted-foreground">
                Loading published duties…
              </p>
            ) : loadError ? (
              <div role="alert" className="space-y-2 text-sm text-destructive">
                <p>{loadError}</p>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setRetry((value) => value + 1)}
                >
                  Retry duties
                </Button>
              </div>
            ) : duties.length ? (
              <>
                <h3 className="text-sm font-semibold">Published shifts</h3>
                <ul className="divide-y divide-border-soft">
                  {duties.map((duty) => (
                    <li key={duty.id} className="py-2 text-sm">
                      <p>
                        {dateTime.format(new Date(duty.startsAt!))} –{" "}
                        {dateTime.format(new Date(duty.endsAt!))}
                      </p>
                      {duty.attendance &&
                        duty.attendance.outcome !== "EXCUSED" && (
                          <p className="mt-1 text-sm text-destructive">
                            Correct attendance to Excused before approving.
                          </p>
                        )}
                    </li>
                  ))}
                </ul>
                <label className="flex items-start gap-2 rounded-lg border border-border p-3 text-sm">
                  <input
                    type="checkbox"
                    checked={releaseDuties}
                    disabled={saving || attendanceBlocked}
                    onChange={(event) => setReleaseDuties(event.target.checked)}
                    className="mt-1 focus-visible:ring-3 focus-visible:ring-primary/30"
                  />
                  <span className="font-medium">
                    Release conflicting published duties
                  </span>
                </label>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                No overlapping shifts.
              </p>
            )}
          </section>
        )}
        <Field
          label={approving ? "Approval reason" : "Rejection reason"}
          required
          error={fieldErrors.reason}
        >
          <textarea
            required
            maxLength={1000}
            value={reason}
            disabled={saving}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-sm font-normal text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30 disabled:opacity-60"
          />
        </Field>
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive-border bg-destructive-soft p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
