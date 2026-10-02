"use client";
import { useCallback, useEffect, useState } from "react";
import { Button, Card, Field, Input } from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import {
  createAttendanceCorrection,
  listAttendanceCorrections,
  listDuties,
  recordAttendance,
  reviewAttendanceCorrection,
} from "@/lib/hris";
import type { AttendanceOutcome, HrisDepartment, HrisDuty } from "@/lib/hris";
function today() {
  return new Date().toISOString().slice(0, 10);
}
function error(e: unknown) {
  return e instanceof ApiRequestError
    ? e.status === 409
      ? "The record changed. Current data was reloaded."
      : e.message
    : "Attendance could not be loaded.";
}
export function AttendancePanel({
  departments,
  canRecord,
  canApprove,
}: {
  departments: HrisDepartment[];
  canRecord: boolean;
  canApprove: boolean;
}) {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [departmentId, setDepartmentId] = useState("");
  const [duties, setDuties] = useState<HrisDuty[]>([]);
  const [corrections, setCorrections] = useState<
    Awaited<ReturnType<typeof listAttendanceCorrections>>
  >([]);
  const [selected, setSelected] = useState<HrisDuty | null>(null);
  const [correcting, setCorrecting] = useState(false);
  const [outcome, setOutcome] = useState<AttendanceOutcome>("PRESENT");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [breakMinutes, setBreakMinutes] = useState("0");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const q = { from, to, departmentId: departmentId || undefined };
      const [d, c] = await Promise.all([
        listDuties(q),
        listAttendanceCorrections(q),
      ]);
      setDuties(d);
      setCorrections(c);
    } catch (e) {
      setMessage(error(e));
    }
  }, [from, to, departmentId]);
  useEffect(() => {
    void load();
  }, [load]);
  async function submit() {
    if (!selected) return;
    try {
      const payload = {
        outcome,
        actualStart:
          outcome === "PRESENT" && start
            ? `${selected.date}T${start}:00+08:00`
            : null,
        actualEnd:
          outcome === "PRESENT" && end
            ? `${selected.date}T${end}:00+08:00`
            : null,
        breakMinutes: Number(breakMinutes),
      };
      if (correcting && selected.attendance)
        await createAttendanceCorrection(selected.attendance.id, {
          version: selected.attendance.version,
          proposal: payload,
          reason,
        });
      else await recordAttendance(selected.id, { ...payload, reason });
      setSelected(null);
      setReason("");
      setMessage(
        correcting ? "Correction request submitted." : "Attendance recorded.",
      );
      await load();
    } catch (e) {
      setMessage(error(e));
      await load();
    }
  }
  async function review(id: string, decision: "APPROVED" | "REJECTED") {
    const text = window.prompt(
      `${decision === "APPROVED" ? "Approve" : "Reject"} reason`,
    );
    if (!text?.trim()) return;
    try {
      await reviewAttendanceCorrection(id, { decision, reason: text.trim() });
      setMessage("Correction reviewed.");
      await load();
    } catch (e) {
      setMessage(error(e));
      await load();
    }
  }
  return (
    <section className="space-y-4">
      <Card title="Attendance">
        <div className="grid gap-3 md:grid-cols-4">
          <Field label="From">
            <Input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
            />
          </Field>
          <Field label="To">
            <Input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
            />
          </Field>
          <Field label="Department">
            <select
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-end">
            <Button variant="secondary" onClick={() => void load()}>
              Refresh
            </Button>
          </div>
        </div>
      </Card>
      {message && (
        <p
          role="status"
          className="rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {message}
        </p>
      )}
      <Card title="Published duties">
        <div className="overflow-x-auto">
          <table className="w-full min-w-180 text-sm">
            <thead>
              <tr>
                <th>Date</th>
                <th>Duty</th>
                <th>Status</th>
                <th>Attendance</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {duties
                .filter((d) => !d.released)
                .map((d) => (
                  <tr key={d.id} className="border-t border-border-soft">
                    <td className="py-3">{d.date}</td>
                    <td>{d.kind}</td>
                    <td>{d.attendanceState}</td>
                    <td>{d.attendance?.outcome ?? "Not recorded"}</td>
                    <td className="text-right">
                      {canRecord &&
                        d.kind === "SHIFT" &&
                        (d.attendance ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setSelected(d);
                              setCorrecting(true);
                              setOutcome(d.attendance!.outcome);
                            }}
                          >
                            Request correction
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => {
                              setSelected(d);
                              setCorrecting(false);
                            }}
                          >
                            Record
                          </Button>
                        ))}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>
      {selected && (
        <Card
          title={
            correcting ? "Request attendance correction" : "Record attendance"
          }
        >
          <div className="grid gap-3 md:grid-cols-3">
            <Field label="Outcome">
              <select
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm"
                value={outcome}
                onChange={(e) =>
                  setOutcome(e.target.value as AttendanceOutcome)
                }
              >
                <option>PRESENT</option>
                <option>ABSENT</option>
                <option>EXCUSED</option>
              </select>
            </Field>
            {outcome === "PRESENT" && (
              <>
                <Field label="Actual start">
                  <Input
                    type="time"
                    value={start}
                    onChange={(e) => setStart(e.target.value)}
                  />
                </Field>
                <Field label="Actual end">
                  <Input
                    type="time"
                    value={end}
                    onChange={(e) => setEnd(e.target.value)}
                  />
                </Field>
                <Field label="Break minutes">
                  <Input
                    type="number"
                    min="0"
                    value={breakMinutes}
                    onChange={(e) => setBreakMinutes(e.target.value)}
                  />
                </Field>
              </>
            )}
            <Field label="Reason">
              <Input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </Field>
          </div>
          <div className="mt-4 flex gap-2">
            <Button onClick={() => void submit()} disabled={!reason.trim()}>
              {correcting ? "Submit correction" : "Save attendance"}
            </Button>
            <Button variant="secondary" onClick={() => setSelected(null)}>
              Cancel
            </Button>
          </div>
        </Card>
      )}
      <Card title="Correction requests">
        <div className="space-y-2">
          {corrections.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between border-b border-border-soft py-3 text-sm"
            >
              <span>
                {c.status} · {c.reason}
              </span>
              {canApprove && c.status === "PENDING" && (
                <span className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => void review(c.id, "APPROVED")}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => void review(c.id, "REJECTED")}
                  >
                    Reject
                  </Button>
                </span>
              )}
            </div>
          ))}
          {!corrections.length && (
            <p className="text-sm text-muted-foreground">
              No correction requests in this range.
            </p>
          )}
        </div>
      </Card>
    </section>
  );
}
