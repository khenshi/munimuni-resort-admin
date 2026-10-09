"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActionPill,
  ActionButton,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  Button,
  Card,
  Field,
  Input,
  Select,
  Dialog,
  TablePagination,
  DEFAULT_PAGE_SIZE,
} from "@/components/ui";
import { HrisStatus, hrisLabel } from "./hris-status";
import { AttendanceDialog } from "./attendance-dialog";
import { ApiRequestError } from "@/lib/api";
import {
  listAttendanceCorrections,
  listDuties,
  listStaffProfiles,
  reviewAttendanceCorrection,
} from "@/lib/hris";
import type { HrisDepartment, HrisDuty, StaffProfile } from "@/lib/hris";

function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
function error(e: unknown) {
  return e instanceof ApiRequestError
    ? e.message
    : "Attendance could not be loaded.";
}
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Manila",
  hour: "2-digit",
  minute: "2-digit",
});
const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  month: "short",
  day: "numeric",
  year: "numeric",
});

export function AttendancePanel({
  departments,
  canRecord,
  canApprove,
  canReadStaff = false,
}: {
  departments: HrisDepartment[];
  canRecord: boolean;
  canApprove: boolean;
  canReadStaff?: boolean;
}) {
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [departmentId, setDepartmentId] = useState("");
  const [duties, setDuties] = useState<HrisDuty[]>([]);
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [corrections, setCorrections] = useState<
    Awaited<ReturnType<typeof listAttendanceCorrections>>
  >([]);
  const [selected, setSelected] = useState<HrisDuty | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [reviewing, setReviewing] = useState<{
    id: string;
    decision: "APPROVED" | "REJECTED";
  } | null>(null);
  const [reviewReason, setReviewReason] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const busy = useRef(false);
  const generation = useRef(0);
  const load = useCallback(async () => {
    const request = ++generation.current;
    setLoading(true);
    setLoadError(null);
    if (
      !from ||
      !to ||
      from > to ||
      (Date.parse(to) - Date.parse(from)) / 86400000 > 92
    ) {
      setLoadError("Choose a date range of up to 93 days.");
      setLoading(false);
      return;
    }
    try {
      const q = { from, to, departmentId: departmentId || undefined };
      const [d, c] = await Promise.all([
        listDuties(q),
        listAttendanceCorrections(q),
      ]);
      if (request !== generation.current) return;
      setDuties(d);
      setCorrections(c);
      setPage(1);
    } catch (e) {
      if (request === generation.current) setLoadError(error(e));
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [from, to, departmentId]);
  useEffect(() => {
    const requestSequence = generation;
    void load();
    return () => {
      requestSequence.current++;
    };
  }, [load]);
  useEffect(() => {
    if (!canReadStaff) return;
    let cancelled = false;
    async function loadStaff() {
      const all: StaffProfile[] = [];
      let page = 1;
      do {
        const result = await listStaffProfiles({ page, limit: 100 });
        if (cancelled) return;
        all.push(...result.data);
        if (page >= result.pagination.totalPages) break;
        page++;
      } while (!cancelled);
      setStaff(all);
    }
    void loadStaff().catch(() => {
      /* Duties remain usable if staff details are unavailable. */
    });
    return () => {
      cancelled = true;
    };
  }, [canReadStaff]);
  const staffName = (id: string) => {
    const s = staff.find((s) => s.id === id);
    return s ? `${s.firstName} ${s.lastName}` : "Staff details unavailable";
  };
  const visible = duties.filter((d) => !d.released);
  const rows = visible.slice((page - 1) * pageSize, page * pageSize);
  const closeReview = () => {
    if (!busy.current) setReviewing(null);
  };
  async function review(event: React.FormEvent) {
    event.preventDefault();
    if (!reviewing || busy.current) return;
    if (!reviewReason.trim()) {
      setReviewError("Enter a reason.");
      return;
    }
    busy.current = true;
    setReviewBusy(true);
    setReviewError(null);
    try {
      await reviewAttendanceCorrection(reviewing.id, {
        decision: reviewing.decision,
        reason: reviewReason.trim(),
      });
      setReviewing(null);
      setMessage("Correction reviewed.");
      await load();
    } catch (e) {
      setReviewError(
        e instanceof ApiRequestError
          ? e.message
          : "Correction could not be reviewed. Try again.",
      );
    } finally {
      busy.current = false;
      setReviewBusy(false);
    }
  }
  return (
    <section className="space-y-4">
      <Card>
        <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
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
          <Button
            variant="secondary"
            onClick={() => void load()}
            disabled={loading}
          >
            Refresh
          </Button>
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
        <p role="status" className="text-sm text-foreground-soft">
          {message}
        </p>
      )}
      <Card title="Attendance">
        <Table
          label="Attendance"
          columns={[
            { width: 140 },
            ...(canReadStaff ? [{ width: 210 }] : []),
            { width: 190 },
            { width: 140 },
            { width: 140 },
            { width: 60, fixed: true },
          ]}
        >
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              {canReadStaff && <TableHead>Staff</TableHead>}
              <TableHead>Scheduled duty</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Outcome</TableHead>
              <TableHead sticky>Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading || loadError || !rows.length ? (
              <TableRow>
                <TableCell
                  colSpan={canReadStaff ? 6 : 5}
                  className="py-10 text-center text-muted-foreground"
                >
                  {loading ? (
                    <span role="status">Loading published duties…</span>
                  ) : loadError ? (
                    "Attendance is unavailable."
                  ) : (
                    "No duties for these filters."
                  )}
                </TableCell>
              </TableRow>
            ) : (
              rows.map((d) => (
                <TableRow key={d.id}>
                  <TableCell>
                    {dateFormat.format(new Date(`${d.date}T00:00:00+08:00`))}
                  </TableCell>
                  {canReadStaff && (
                    <TableCell>{staffName(d.staffId)}</TableCell>
                  )}
                  <TableCell>
                    <span>{hrisLabel(d.kind)}</span>
                    {d.startsAt && d.endsAt && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {timeFormat.format(new Date(d.startsAt))}–
                        {timeFormat.format(new Date(d.endsAt))}
                        {new Date(d.endsAt).getTime() + 8 * 3600000 >=
                        Date.parse(`${d.date}T00:00:00Z`) + 86400000
                          ? " (+1 day)"
                          : ""}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <HrisStatus value={d.attendanceState} />
                  </TableCell>
                  <TableCell>
                    {d.attendance ? (
                      <HrisStatus value={d.attendance.outcome} />
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell sticky>
                    {canRecord && d.kind === "SHIFT" && (
                      <ActionPill>
                        <ActionButton
                          action={d.attendance ? "correction" : "record"}
                          size="sm"
                          onClick={() => setSelected(d)}
                          disabled={
                            !d.startsAt || Date.parse(d.startsAt) > Date.now()
                          }
                        >
                          {d.attendance ? "Request correction" : "Record"}
                        </ActionButton>
                      </ActionPill>
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        {!loadError && !loading && (
          <TablePagination
            page={page}
            totalPages={Math.ceil(visible.length / pageSize)}
            total={visible.length}
            count={rows.length}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        )}
      </Card>
      <details className="rounded-xl border border-border bg-surface">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold">
          Correction requests{" "}
          <span className="ml-1 font-normal text-muted-foreground">
            ({loading || loadError ? "—" : corrections.length})
          </span>
        </summary>
        <div className="px-4 pb-4">
          <div className="space-y-2">
            {loading ? (
              <p className="py-4 text-sm text-muted-foreground">
                Loading correction requests…
              </p>
            ) : loadError ? (
              <p className="py-4 text-sm text-muted-foreground">
                Correction requests are unavailable.
              </p>
            ) : corrections.length ? (
              corrections.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-border-soft py-3 text-sm last:border-0"
                >
                  <div className="min-w-0 flex-1">
                    <HrisStatus value={c.status} />
                    <p className="mt-2 wrap-anywhere text-foreground-soft">
                      {c.reason}
                    </p>
                  </div>
                  {canApprove && c.status === "PENDING" && (
                    <span className="flex gap-2">
                      {(["APPROVED", "REJECTED"] as const).map((decision) => (
                        <Button
                          key={decision}
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setReviewing({ id: c.id, decision });
                            setReviewReason("");
                            setReviewError(null);
                          }}
                        >
                          {decision === "APPROVED" ? "Approve" : "Reject"}
                        </Button>
                      ))}
                    </span>
                  )}
                </div>
              ))
            ) : (
              <p className="py-4 text-sm text-muted-foreground">
                No correction requests.
              </p>
            )}
          </div>
        </div>
      </details>
      {selected && (
        <AttendanceDialog
          duty={selected}
          staffName={canReadStaff ? staffName(selected.staffId) : undefined}
          onClose={() => setSelected(null)}
          onSaved={(text) => {
            setSelected(null);
            setMessage(text);
            void load();
          }}
        />
      )}
      {reviewing && (
        <Dialog
          title={
            reviewing.decision === "APPROVED"
              ? "Approve correction"
              : "Reject correction"
          }
          onClose={closeReview}
          footer={
            <div className="flex justify-end gap-2">
              <Button
                variant="secondary"
                onClick={closeReview}
                disabled={reviewBusy}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="attendance-review"
                disabled={reviewBusy}
              >
                {reviewBusy
                  ? "Saving…"
                  : reviewing.decision === "APPROVED"
                    ? "Approve"
                    : "Reject"}
              </Button>
            </div>
          }
        >
          <form id="attendance-review" onSubmit={review} className="space-y-4">
            {reviewError && (
              <p role="alert" className="text-sm text-destructive">
                {reviewError}
              </p>
            )}
            <Field label="Reason" required>
              <textarea
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm font-normal text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                required
                rows={3}
                maxLength={500}
                value={reviewReason}
                onChange={(e) => setReviewReason(e.target.value)}
                disabled={reviewBusy}
              />
            </Field>
          </form>
        </Dialog>
      )}
    </section>
  );
}
