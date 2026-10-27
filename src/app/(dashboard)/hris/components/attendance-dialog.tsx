"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import { createAttendanceCorrection, recordAttendance } from "@/lib/hris";
import {
  hrisErrorMessage,
  hrisFieldErrors,
  isHrisConcurrencyConflict,
} from "@/lib/hris/error-messages";
import type { AttendanceOutcome, HrisDuty } from "@/lib/hris";
import { formatShiftTime } from "./shift-time";

const TIME_STEP_MINUTES = 30;
const STANDARD_TIMES = Array.from(
  { length: (24 * 60) / TIME_STEP_MINUTES },
  (_, index) => {
    const totalMinutes = index * TIME_STEP_MINUTES;
    return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(
      totalMinutes % 60,
    ).padStart(2, "0")}`;
  },
);

function manilaParts(value: string | null | undefined) {
  if (!value) return { date: "", time: "" };
  const shifted = new Date(new Date(value).getTime() + 8 * 60 * 60 * 1000)
    .toISOString();
  return { date: shifted.slice(0, 10), time: shifted.slice(11, 16) };
}

function nextDate(value: string) {
  return new Date(Date.parse(`${value}T00:00:00Z`) + 86400000)
    .toISOString()
    .slice(0, 10);
}

function timeOptions(...values: string[]) {
  return [...new Set([...STANDARD_TIMES, ...values.filter(Boolean)])].sort();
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
  const initialStart = manilaParts(attendance?.actualStart);
  const initialEnd = manilaParts(attendance?.actualEnd);
  const initialDate = initialStart.date || duty.date;
  const [outcome, setOutcome] = useState<AttendanceOutcome>(
    attendance?.outcome ?? "PRESENT",
  );
  const [attendanceDate, setAttendanceDate] = useState(initialDate);
  const [start, setStart] = useState(initialStart.time);
  const [end, setEnd] = useState(initialEnd.time);
  const [endsNextDay, setEndsNextDay] = useState(
    Boolean(initialEnd.date && initialEnd.date > initialDate),
  );
  const [breakMinutes, setBreakMinutes] = useState(
    String(attendance?.breakMinutes ?? 0),
  );
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [stale, setStale] = useState(false);
  const busy = useRef(false);
  const close = useCallback(() => {
    if (!busy.current) onClose();
  }, [onClose]);

  const startParts = manilaParts(duty.startsAt);
  const endParts = manilaParts(duty.endsAt);
  const startOptions = useMemo(
    () => timeOptions(startParts.time, initialStart.time),
    [initialStart.time, startParts.time],
  );
  const endOptions = useMemo(() => {
    const options = timeOptions(endParts.time, initialEnd.time, end);
    return endsNextDay || !start
      ? options
      : options.filter((value) => value > start);
  }, [end, endParts.time, endsNextDay, initialEnd.time, start]);
  const resolvedEndDate = attendanceDate
    ? endsNextDay
      ? nextDate(attendanceDate)
      : attendanceDate
    : "";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy.current || stale) return;
    setError(null);
    setFieldErrors({});
    if (outcome === "PRESENT" && (start || end) && !attendanceDate) {
      setError("Choose an attendance date.");
      return;
    }
    const actualStart =
      outcome === "PRESENT" && start && attendanceDate
        ? `${attendanceDate}T${start}:00+08:00`
        : null;
    const actualEnd =
      outcome === "PRESENT" && end && resolvedEndDate
        ? `${resolvedEndDate}T${end}:00+08:00`
        : null;
    const minutes = outcome === "PRESENT" ? Number(breakMinutes) : 0;
    const reasonValue = attendance
      ? reason.trim()
      : "Initial attendance recorded";
    if (attendance && !reasonValue) {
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
          reason: reasonValue,
        });
      else
        await recordAttendance(duty.id, { ...proposal, reason: reasonValue });
      onSaved(
        attendance ? "Correction request submitted." : "Attendance recorded.",
      );
    } catch (e) {
      const conflict = isHrisConcurrencyConflict(e);
      setStale(conflict);
      setFieldErrors(hrisFieldErrors(e));
      setError(
        hrisErrorMessage(
          e,
          "Attendance could not be saved. Check the details and try again.",
          "attendance record",
        ),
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
          <Field label="Outcome" error={fieldErrors.outcome}>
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
              <Field
                label="Attendance date (Manila)"
                error={fieldErrors.actualStart}
              >
                <Input
                  type="date"
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Start time (Manila)"
                  error={fieldErrors.actualStart}
                >
                  <Select
                    value={start}
                    onChange={(e) => {
                      const value = e.target.value;
                      setStart(value);
                      if (!endsNextDay && value && end && end <= value)
                        setEnd("");
                    }}
                  >
                    <option value="">Not recorded</option>
                    {startOptions.map((value) => (
                      <option key={value} value={value}>
                        {formatShiftTime(value)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  label="End time (Manila)"
                  error={fieldErrors.actualEnd}
                >
                  <Select
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  >
                    <option value="">Not recorded</option>
                    {endOptions.map((value) => (
                      <option key={value} value={value}>
                        {formatShiftTime(value)}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm text-foreground-soft">
                <input
                  type="checkbox"
                  checked={endsNextDay}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setEndsNextDay(checked);
                    if (!checked && start && end && end <= start) setEnd("");
                  }}
                />
                Ends next day
              </label>
              {endsNextDay && resolvedEndDate && (
                <p className="-mt-2 text-xs text-muted-foreground">
                  End date: {resolvedEndDate} (Manila)
                </p>
              )}
              <Field label="Break (minutes)" error={fieldErrors.breakMinutes}>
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
          {attendance && (
            <Field label="Reason" required error={fieldErrors.reason}>
              <textarea
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm font-normal text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                required
                maxLength={500}
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
          )}
        </fieldset>
      </form>
    </Dialog>
  );
}
