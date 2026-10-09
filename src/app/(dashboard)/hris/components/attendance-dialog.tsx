"use client";

import { useRef, useState } from "react";
import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { createAttendanceCorrection, recordAttendance } from "@/lib/hris";
import type { AttendanceOutcome, HrisDuty } from "@/lib/hris";

function localTime(value: string | null | undefined) {
  return value
    ? new Date(new Date(value).getTime() + 8 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 16)
    : "";
}

export function AttendanceDialog({
  duty,
  staffName,
  onClose,
  onSaved,
}: {
  duty: HrisDuty;
  staffName?: string;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const attendance = duty.attendance;
  const [outcome, setOutcome] = useState<AttendanceOutcome>(
    attendance?.outcome ?? "PRESENT",
  );
  const [start, setStart] = useState(localTime(attendance?.actualStart));
  const [end, setEnd] = useState(localTime(attendance?.actualEnd));
  const [breakMinutes, setBreakMinutes] = useState(
    String(attendance?.breakMinutes ?? 0),
  );
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [stale, setStale] = useState(false);
  const busy = useRef(false);
  const close = () => {
    if (!busy.current) onClose();
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy.current || stale) return;
    setError(null);
    const actualStart =
      outcome === "PRESENT" && start ? `${start}:00+08:00` : null;
    const actualEnd = outcome === "PRESENT" && end ? `${end}:00+08:00` : null;
    const minutes = outcome === "PRESENT" ? Number(breakMinutes) : 0;
    if (!reason.trim()) {
      setError("Enter a reason.");
      return;
    }
    if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) {
      setError("Enter a break between 0 and 1,440 minutes.");
      return;
    }
    if (
      [actualStart, actualEnd].some(
        (value) =>
          value &&
          (!Number.isFinite(Date.parse(value)) ||
            Date.parse(value) > Date.now()),
      )
    ) {
      setError("Actual times cannot be in the future.");
      return;
    }
    if (
      actualStart &&
      actualEnd &&
      Date.parse(actualEnd) <= Date.parse(actualStart)
    ) {
      setError("Actual end must be after actual start.");
      return;
    }
    if (minutes && (!actualStart || !actualEnd)) {
      setError("Enter both actual times to record a break.");
      return;
    }
    if (
      actualStart &&
      actualEnd &&
      minutes > (Date.parse(actualEnd) - Date.parse(actualStart)) / 60000
    ) {
      setError("Break cannot exceed the time worked.");
      return;
    }
    busy.current = true;
    setSaving(true);
    try {
      const proposal = {
        outcome,
        actualStart,
        actualEnd,
        breakMinutes: minutes,
      };
      if (attendance)
        await createAttendanceCorrection(attendance.id, {
          version: attendance.version,
          proposal,
          reason: reason.trim(),
        });
      else
        await recordAttendance(duty.id, { ...proposal, reason: reason.trim() });
      onSaved(
        attendance ? "Correction request submitted." : "Attendance recorded.",
      );
    } catch (e) {
      const conflict = e instanceof ApiRequestError && e.status === 409;
      setStale(conflict);
      setError(
        conflict
          ? "Attendance changed. Close and reopen this record."
          : e instanceof ApiRequestError
            ? e.message
            : "Attendance could not be saved. Try again.",
      );
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog
      title={attendance ? "Request attendance correction" : "Record attendance"}
      description={[staffName, duty.date].filter(Boolean).join(" · ")}
      onClose={close}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="attendance-form"
            disabled={saving || stale}
          >
            {saving
              ? "Saving…"
              : attendance
                ? "Submit correction"
                : "Save attendance"}
          </Button>
        </div>
      }
    >
      <form id="attendance-form" onSubmit={submit} className="space-y-4">
        {error && (
          <p
            role="alert"
            className="rounded-lg border border-destructive-border bg-destructive-soft px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <fieldset disabled={saving} className="space-y-4">
          <Field label="Outcome">
            <Select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as AttendanceOutcome)}
            >
              <option value="PRESENT">Present</option>
              <option value="ABSENT">Absent</option>
              <option value="EXCUSED">Excused</option>
            </Select>
          </Field>
          {outcome === "PRESENT" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Actual start (Manila)">
                  <Input
                    type="datetime-local"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </Field>
                <Field label="Actual end (Manila)">
                  <Input
                    type="datetime-local"
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </Field>
              </div>
              <Field label="Break (minutes)">
                <Input
                  type="number"
                  min={0}
                  max={1440}
                  step={1}
                  value={breakMinutes}
                  onChange={(e) => setBreakMinutes(e.target.value)}
                />
              </Field>
            </>
          )}
          <Field label="Reason" required>
            <textarea
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm font-normal text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              required
              maxLength={500}
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </fieldset>
      </form>
    </Dialog>
  );
}
