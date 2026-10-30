"use client";

import { useId, useState } from "react";
import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import type { HrisShiftTemplate, RosterEntry, StaffProfile } from "@/lib/hris";
import { rosterAddDays, rosterClock } from "./roster-time";
import { formatShiftTime } from "./shift-time";

export function RosterEntryDialog({
  staff,
  templates,
  weekStart,
  initial,
  onClose,
  onApply,
  onDelete,
}: {
  staff: StaffProfile[];
  templates: HrisShiftTemplate[];
  weekStart: string;
  initial: { entry?: RosterEntry; staffId?: string; date?: string };
  onClose: () => void;
  onApply: (entry: RosterEntry) => string | null;
  onDelete?: () => void;
}) {
  const formId = useId();
  const entry = initial.entry;
  const [staffId, setStaffId] = useState(
    entry?.staffId ?? initial.staffId ?? "",
  );
  const [date, setDate] = useState(entry?.date ?? initial.date ?? weekStart);
  const [kind, setKind] = useState<"SHIFT" | "DAY_OFF">(entry?.kind ?? "SHIFT");
  const [templateId, setTemplateId] = useState(
    entry?.kind === "SHIFT" &&
      templates.some((t) => t.id === entry.templateId && t.active)
      ? (entry.templateId ?? "")
      : "",
  );
  const [start, setStart] = useState(
    entry?.kind === "SHIFT" ? rosterClock(entry.startsAt) : "08:00",
  );
  const [end, setEnd] = useState(
    entry?.kind === "SHIFT" ? rosterClock(entry.endsAt) : "17:00",
  );
  const [error, setError] = useState<string | null>(null);
  const overnight = Boolean(start && end && end <= start);
  const disabled = !staffId || !date || (kind === "SHIFT" && (!start || !end));
  function apply() {
    if (disabled) return;
    if (date < weekStart || date > rosterAddDays(weekStart, 6)) {
      setError("Choose a date in this week.");
      return;
    }
    const next: RosterEntry =
      kind === "DAY_OFF"
        ? { staffId, date, kind }
        : {
            staffId,
            date,
            kind,
            startsAt: `${date}T${start}:00+08:00`,
            endsAt: `${rosterAddDays(date, overnight ? 1 : 0)}T${end}:00+08:00`,
            ...(templateId ? { templateId } : {}),
          };
    const failure = onApply(next);
    if (failure) setError(failure);
    else onClose();
  }
  return (
    <Dialog
      title={entry ? "Edit duty" : "Add duty"}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          {entry && onDelete ? (
            <Button variant="danger" onClick={onDelete}>
              Delete duty
            </Button>
          ) : (
            <span aria-hidden="true" />
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button form={formId} type="submit" disabled={disabled}>
              {entry ? "Apply changes" : "Add to roster"}
            </Button>
          </div>
        </div>
      }
    >
      <form
        id={formId}
        onSubmit={(event) => {
          event.preventDefault();
          apply();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        {error && (
          <p role="alert" className="text-sm text-destructive sm:col-span-2">
            {error}
          </p>
        )}
        <div className="sm:col-span-2">
          <Field label="Staff" required>
            <Select
              required
              value={staffId}
              onChange={(event) => setStaffId(event.target.value)}
            >
              <option value="">Select staff</option>
              {entry && !staff.some((p) => p.id === entry.staffId) && (
                <option value={entry.staffId}>
                  {entry.staffId} (unavailable)
                </option>
              )}
              {staff.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.firstName} {person.lastName} · {person.employeeNumber}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Date" required>
          <Input
            required
            type="date"
            min={weekStart}
            max={rosterAddDays(weekStart, 6)}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <Field label="Duty">
          <Select
            value={kind}
            onChange={(event) =>
              setKind(event.target.value as "SHIFT" | "DAY_OFF")
            }
          >
            <option value="SHIFT">Shift</option>
            <option value="DAY_OFF">Day off</option>
          </Select>
        </Field>
        {kind === "SHIFT" && (
          <>
            <div className="sm:col-span-2">
              <Field label="Template">
                <Select
                  value={templateId}
                  onChange={(event) => {
                    const template = templates.find(
                      (item) => item.id === event.target.value,
                    );
                    setTemplateId(event.target.value);
                    if (template) {
                      setStart(template.startTime);
                      setEnd(template.endTime);
                    }
                  }}
                >
                  <option value="">Custom hours</option>
                  {templates
                    .filter((t) => t.active)
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} · {formatShiftTime(t.startTime)}–
                        {formatShiftTime(t.endTime)}
                      </option>
                    ))}
                </Select>
              </Field>
            </div>
            <Field label="Start" required>
              <Input
                required
                type="time"
                value={start}
                onChange={(event) => {
                  setStart(event.target.value);
                  setTemplateId("");
                }}
              />
            </Field>
            <Field label="End" required>
              <Input
                required
                type="time"
                value={end}
                onChange={(event) => {
                  setEnd(event.target.value);
                  setTemplateId("");
                }}
              />
            </Field>
            {overnight && (
              <p className="text-xs text-muted-foreground sm:col-span-2">
                {start === end
                  ? "24-hour shift · Ends next day"
                  : "Ends next day"}
              </p>
            )}
          </>
        )}
      </form>
    </Dialog>
  );
}
