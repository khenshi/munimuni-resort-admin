"use client";
import { useCallback, useEffect, useState } from "react";
import {
  Button,
  Card,
  Field,
  Input,
  Select,
  EmptyState,
} from "@/components/ui";
import { HrisStatus, hrisLabel } from "./hris-status";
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
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [messageIsError, setMessageIsError] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const q = { from, to, departmentId: departmentId || undefined };
      const [d, c] = await Promise.all([
        listDuties(q),
        listAttendanceCorrections(q),
      ]);
      setDuties(d);
      setCorrections(c);
    } catch (e) {
      setLoadError(error(e));
    } finally {
      setLoading(false);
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
      setMessageIsError(false);
      setMessage(
        correcting ? "Correction request submitted." : "Attendance recorded.",
      );
      await load();
    } catch (e) {
      setMessageIsError(true);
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
      setMessageIsError(false);
      setMessage("Correction reviewed.");
      await load();
    } catch (e) {
      setMessageIsError(true);
      setMessage(error(e));
      await load();
    }
  }
  return (
    <section className="space-y-4">
      <Card title="Attendance filters">
        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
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
            <Select
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex items-end">
            <Button
              variant="secondary"
              onClick={() => void load()}
              disabled={loading}
            >
              Refresh
            </Button>
          </div>
        </div>
      </Card>
      {loadError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive-border bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{loadError}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      {message && (
        <p
          role={messageIsError ? "alert" : "status"}
          className={`rounded-lg border px-4 py-3 text-sm ${messageIsError ? "border-destructive-border bg-destructive-soft text-destructive" : "border-primary/20 bg-primary-soft"}`}
        >
          {message}
        </p>
      )}
      <Card title="Published duties">
        {loading ? (
          <p
            role="status"
            className="py-12 text-center text-sm text-muted-foreground"
          >
            Loading published duties…
          </p>
        ) : loadError ? (
          <EmptyState
            title="Attendance could not be loaded"
            description="Try loading this date range again."
          />
        ) : duties.some((d) => !d.released) ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-180 text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th scope="col" className="px-3 py-3 font-semibold">
                    Date
                  </th>
                  <th scope="col" className="px-3 py-3 font-semibold">
                    Duty
                  </th>
                  <th scope="col" className="px-3 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-3 py-3 font-semibold">
                    Attendance
                  </th>
                  <th
                    scope="col"
                    className="px-3 py-3 text-right font-semibold"
                  >
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {duties
                  .filter((d) => !d.released)
                  .map((d) => (
                    <tr
                      key={d.id}
                      className="border-b border-border-soft last:border-0"
                    >
                      <td className="px-3 py-3">{d.date}</td>
                      <td className="px-3 py-3">{hrisLabel(d.kind)}</td>
                      <td className="px-3 py-3">
                        <HrisStatus value={d.attendanceState} />
                      </td>
                      <td className="px-3 py-3">
                        {d.attendance ? (
                          <HrisStatus value={d.attendance.outcome} />
                        ) : (
                          <span className="text-muted-foreground">
                            Not recorded
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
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
        ) : (
          <EmptyState
            title="No published duties"
            description="No current duties match this department and date range."
          />
        )}
      </Card>
      {selected && (
        <Card
          title={
            correcting ? "Request attendance correction" : "Record attendance"
          }
        >
          <p className="mb-3 text-xs text-muted-foreground">
            Times use Manila time.
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Outcome">
              <Select
                value={outcome}
                onChange={(e) =>
                  setOutcome(e.target.value as AttendanceOutcome)
                }
              >
                <option value="PRESENT">Present</option>
                <option value="ABSENT">Absent</option>
                <option value="EXCUSED">Excused</option>
              </Select>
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
          <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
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
        {loading ? (
          <p
            role="status"
            className="py-12 text-center text-sm text-muted-foreground"
          >
            Loading correction requests…
          </p>
        ) : loadError ? (
          <EmptyState
            title="Correction requests could not be loaded"
            description="Try loading this date range again."
          />
        ) : (
          <div className="space-y-2">
            {corrections.map((c) => (
              <div
                key={c.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft py-3 text-sm last:border-0"
              >
                <div className="min-w-0 flex-1">
                  <HrisStatus value={c.status} />
                  <p className="mt-2 text-sm wrap-anywhere text-foreground-soft">
                    {c.reason}
                  </p>
                </div>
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
        )}
      </Card>
    </section>
  );
}
