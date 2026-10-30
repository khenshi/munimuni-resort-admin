"use client";

import { useCallback, useId, useRef, useState } from "react";
import { Button, Dialog, Field } from "@/components/ui";
import { cancelLeave, withdrawMyLeave } from "@/lib/hris";
import type { HrisLeave } from "@/lib/hris";
import { hrisErrorMessage, hrisFieldErrors } from "@/lib/hris/error-messages";

export function LeaveCancelDialog({
  leave,
  selfService,
  onClose,
  onCancelled,
}: {
  leave: HrisLeave;
  selfService: boolean;
  onClose: () => void;
  onCancelled: () => void;
}) {
  const formId = useId();
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const busy = useRef(false);
  const close = useCallback(() => {
    if (!busy.current) onClose();
  }, [onClose]);
  const action = selfService ? "Withdraw request" : "Cancel request";

  async function submit() {
    if (busy.current || (!selfService && !reason.trim())) return;
    busy.current = true;
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      if (selfService)
        await withdrawMyLeave(
          leave.id,
          reason.trim() ? { reason: reason.trim() } : undefined,
        );
      else await cancelLeave(leave.id, { reason: reason.trim() });
      onCancelled();
      onClose();
    } catch (failure) {
      setFieldErrors(hrisFieldErrors(failure));
      setError(
        hrisErrorMessage(
          failure,
          selfService
            ? "The leave request could not be withdrawn. Check its current status and try again."
            : "The leave request could not be cancelled. Check its current status and try again.",
          "leave request",
        ),
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog
      title={selfService ? "Withdraw leave request" : "Cancel leave request"}
      description={
        selfService
          ? "Withdraw this pending request from review."
          : "Remove this leave request from the active leave schedule."
      }
      onClose={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" disabled={saving} onClick={close}>
            Keep request
          </Button>
          <Button
            variant="danger"
            type="submit"
            form={formId}
            loading={saving}
            disabled={saving || (!selfService && !reason.trim())}
          >
            {action}
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="rounded-lg border border-border-soft bg-background p-3 text-sm">
          <p className="font-semibold">
            {leave.from} – {leave.to}
          </p>
          <p className="mt-1 whitespace-pre-wrap break-words text-foreground-soft">
            {leave.reason}
          </p>
        </div>
        {leave.status === "APPROVED" && (
          <p className="text-sm text-muted-foreground">
            Cancelling approved leave does not restore released shifts. Update
            the weekly schedule separately if needed.
          </p>
        )}
        <Field
          label={
            selfService ? "Withdrawal reason (optional)" : "Cancellation reason"
          }
          required={!selfService}
          error={fieldErrors.reason}
        >
          <textarea
            autoFocus
            required={!selfService}
            maxLength={1000}
            rows={3}
            value={reason}
            disabled={saving}
            onChange={(event) => setReason(event.target.value)}
            className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-sm text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30 disabled:opacity-60"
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
