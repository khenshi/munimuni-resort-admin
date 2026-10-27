"use client";

import { useCallback, useId, useRef, useState } from "react";
import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import { createLeave } from "@/lib/hris";
import { hrisErrorMessage, hrisFieldErrors } from "@/lib/hris/error-messages";
import type { HrisCatalogItem, StaffProfile } from "@/lib/hris";

const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(
    new Date(),
  );

export function LeaveRequestDialog({
  staff,
  leaveTypes,
  onClose,
  onSubmitted,
}: {
  staff: StaffProfile[];
  leaveTypes: HrisCatalogItem[];
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const formId = useId();
  const [staffId, setStaffId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const close = useCallback(() => {
    if (!savingRef.current) onClose();
  }, [onClose]);
  const disabled =
    saving ||
    !staffId ||
    !typeId ||
    !from ||
    !to ||
    !reason.trim() ||
    to < from;

  async function submit() {
    if (savingRef.current || disabled) return;
    savingRef.current = true;
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      await createLeave({
        staffId,
        leaveTypeId: typeId,
        from,
        to,
        reason: reason.trim(),
      });
      onSubmitted();
      onClose();
    } catch (failure) {
      setFieldErrors(hrisFieldErrors(failure));
      setError(
        hrisErrorMessage(
          failure,
          "The leave request could not be submitted. Check the dates and details, then try again.",
          "leave request",
        ),
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog
      title="Request leave"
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
            Submit request
          </Button>
        </div>
      }
    >
      <form
        id={formId}
        className="grid gap-4 sm:grid-cols-2 [&_input]:text-sm [&_select]:text-sm [&>label]:text-sm"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <div className="sm:col-span-2 [&>label]:text-sm">
          <Field label="Staff" required error={fieldErrors.staffId}>
            <Select
              required
              value={staffId}
              disabled={saving}
              onChange={(event) => setStaffId(event.target.value)}
            >
              <option value="">Select staff</option>
              {staff.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.firstName} {item.lastName} · {item.employeeNumber}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="sm:col-span-2 [&>label]:text-sm">
          <Field label="Leave type" required error={fieldErrors.leaveTypeId}>
            <Select
              required
              value={typeId}
              disabled={saving}
              onChange={(event) => setTypeId(event.target.value)}
            >
              <option value="">Select type</option>
              {leaveTypes
                .filter((item) => item.active)
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
            </Select>
          </Field>
        </div>
        <Field label="From" required error={fieldErrors.from}>
          <Input
            required
            type="date"
            value={from}
            disabled={saving}
            onChange={(event) => setFrom(event.target.value)}
          />
        </Field>
        <Field label="To" required error={fieldErrors.to}>
          <Input
            required
            type="date"
            min={from}
            value={to}
            disabled={saving}
            onChange={(event) => setTo(event.target.value)}
          />
        </Field>
        <div className="sm:col-span-2 [&>label]:text-sm">
          <Field label="Reason" required error={fieldErrors.reason}>
            <textarea
              required
              maxLength={1000}
              rows={3}
              value={reason}
              disabled={saving}
              onChange={(event) => setReason(event.target.value)}
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-sm font-normal text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30 disabled:opacity-60"
            />
          </Field>
        </div>
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive-border bg-destructive-soft p-3 text-sm text-destructive sm:col-span-2"
          >
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
