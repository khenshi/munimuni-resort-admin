"use client";

import { useCallback, useRef, useState } from "react";
import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import { createAttendanceCorrection, recordAttendance } from "@/lib/hris";
import {
  hrisErrorMessage,
  hrisFieldErrors,
  isHrisConcurrencyConflict,
} from "@/lib/hris/error-messages";
import type { AttendanceOutcome, HrisDuty } from "@/lib/hris";
import {
  addDays,
  attendanceTimestamp,
  manilaParts,
  validAttendanceEnd,
} from "./attendance-time";

// Retain original timestamp precision and offset when its controls are unchanged.
function preserveTimestamp(
  value: string | null,
  original: string | null | undefined,
) {
  return value && original && Date.parse(value) === Date.parse(original)
    ? original
    : value;
}

export function AttendanceDialog({
  duty,
  staffName,
  selfService = false,
  onClose,
  onSaved,
}: {
  duty: HrisDuty;
  staffName?: string;
  selfService?: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const attendance = duty.attendance;
  const initialStart = manilaParts(attendance?.actualStart);
  const initialEnd = manilaParts(attendance?.actualEnd);
  const initialDate = initialStart.date || initialEnd.date || duty.date;
  const [outcome, setOutcome] = useState<AttendanceOutcome>(
    attendance?.outcome ?? "PRESENT",
  );
  const [attendanceDate, setAttendanceDate] = useState(initialDate);
  const [start, setStart] = useState(initialStart.time);
  const [end, setEnd] = useState(initialEnd.time);
  const [endDays, setEndDays] = useState(
    initialEnd.date
      ? Math.max(
          0,
          Math.round(
            (Date.parse(initialEnd.date) - Date.parse(initialDate)) / 86400000,
          ),
        )
      : 0,
  );
  const [timeNotice, setTimeNotice] = useState<string | null>(null);
  const [breakMinutes, setBreakMinutes] = useState(
    String(attendance?.breakMinutes ?? 0),
  );
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [stale, setStale] = useState(false);
  const busy = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const close = useCallback(() => {
    if (!busy.current) onCloseRef.current();
  }, []);

  const now = Date.now();
  const today = manilaParts(new Date(now).toISOString()).date;
  const resolvedEndDate = addDays(attendanceDate, endDays);
  function changeTiming(date: string, nextStart: string, days: number) {
    setAttendanceDate(date);
    setStart(nextStart);
    setEndDays(days);
    setTimeNotice(null);
    if (end && !validAttendanceEnd(date, nextStart, end, days, Date.now())) {
      setEnd("");
      setTimeNotice(
        "End time cleared. Choose an end time after the start and no later than now.",
      );
    }
    const startAt = attendanceTimestamp(date, nextStart);
    if (nextStart && (!startAt || Date.parse(startAt) > Date.now())) {
      setStart("");
      setTimeNotice(
        "Start time cleared. Choose a start time no later than now.",
      );
    }
  }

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
        ? preserveTimestamp(
            attendanceTimestamp(attendanceDate, start),
            attendance?.actualStart,
          )
        : null;
    const actualEnd =
      outcome === "PRESENT" && end && resolvedEndDate
        ? preserveTimestamp(
            attendanceTimestamp(resolvedEndDate, end),
            attendance?.actualEnd,
          )
        : null;
    const minutes = outcome === "PRESENT" ? Number(breakMinutes) : 0;
    const reasonValue = reason.trim();
    if (attendance && !reasonValue) {
      setError("Enter a reason.");
      return;
    }
    if (!attendance && selfService) {
      setError("You can only request a correction for recorded attendance.");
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
      Date.parse(actualEnd) - Date.parse(actualStart) > 48 * 3600000
    ) {
      setError("Attendance duration cannot exceed 48 hours.");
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
        if (selfService) {
          await createAttendanceCorrection(
            attendance.id,
            {
              version: attendance.version,
              proposal,
              reason: reasonValue,
            },
            "me",
          );
        } else {
          await createAttendanceCorrection(attendance.id, {
            version: attendance.version,
            proposal,
            reason: reasonValue,
          });
        }
      else await recordAttendance(duty.id, proposal);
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
      title={
        attendance || selfService
          ? "Request attendance correction"
          : "Record attendance"
      }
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
              {attendance ? (
                <Field
                  label="Attendance date (Manila)"
                  error={fieldErrors.actualStart}
                >
                  <Input
                    type="date"
                    value={attendanceDate}
                    max={today}
                    onChange={(e) =>
                      changeTiming(e.target.value, start, endDays)
                    }
                  />
                </Field>
              ) : (
                <p className="text-sm text-foreground-soft">
                  Attendance date:{" "}
                  <span className="font-semibold">{duty.date}</span> (Manila)
                </p>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Start time (Manila)"
                  error={fieldErrors.actualStart}
                >
                  <Input
                    type="time"
                    step="any"
                    value={start}
                    onChange={(e) => {
                      setStart(e.target.value);
                      setTimeNotice(null);
                    }}
                  />
                </Field>
                <Field label="End time (Manila)" error={fieldErrors.actualEnd}>
                  <Input
                    type="time"
                    step="any"
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm text-foreground-soft">
                <input
                  type="checkbox"
                  checked={endDays > 0}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    changeTiming(attendanceDate, start, checked ? 1 : 0);
                  }}
                />
                Ends next day
              </label>
              {endDays > 0 && resolvedEndDate && (
                <p className="-mt-2 text-xs text-muted-foreground">
                  End date: {resolvedEndDate} (Manila)
                </p>
              )}
              {endDays > 1 && (
                <p className="text-xs text-muted-foreground">
                  Existing record spans {endDays} calendar days. Its end date is
                  preserved until you change the next-day option.
                </p>
              )}
              {timeNotice && (
                <p role="status" className="text-sm text-foreground-muted">
                  {timeNotice}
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
