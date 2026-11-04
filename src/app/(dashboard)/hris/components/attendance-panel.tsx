"use client";
import { HrisToolbarActions } from "./hris-toolbar-actions";

import { ChevronDown } from "lucide-react";
import { isOwnStaffProfile, isSelfReview } from "@/lib/hris/ownership";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Select,
  Dialog,
  TablePagination,
  DEFAULT_PAGE_SIZE,
  StatusBadge,
} from "@/components/ui";
import { HrisStatus, hrisLabel } from "./hris-status";
import { AttendanceDialog } from "./attendance-dialog";
import { AttendanceHistoryDialog } from "./attendance-history-dialog";
import { useAutoDismissNotice } from "./use-auto-dismiss-notice";
import {
  dateRangeForPreset,
  HrisFilterControls,
  manilaToday,
  type DateRangePreset,
} from "./hris-filter-controls";
import {
  listAttendanceCorrections,
  listDuties,
  listLeaves,
  listStaffProfiles,
  reviewAttendanceCorrection,
} from "@/lib/hris";
import { hrisErrorMessage } from "@/lib/hris/error-messages";
import type { HrisDepartment, HrisDuty, StaffProfile } from "@/lib/hris";
import { formatHrisDate, formatHrisDateRange } from "./hris-date";

function error(e: unknown) {
  return hrisErrorMessage(
    e,
    "Attendance records could not be loaded. Check your filters and try again.",
    "attendance records",
  );
}
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Manila",
  hour: "2-digit",
  minute: "2-digit",
});

export function AttendancePanel({
  departments,
  canRecord,
  canApprove,
  canReadStaff = false,
  canReadHistory = false,
  currentActor,
  canReadActors = false,
  toolbarTarget,
}: {
  departments: HrisDepartment[];
  canRecord: boolean;
  canApprove: boolean;
  canReadStaff?: boolean;
  canReadHistory?: boolean;
  currentActor?: { id: string; name: string };
  canReadActors?: boolean;
  toolbarTarget?: HTMLElement | null;
}) {
  const initialDate = manilaToday();
  const initialRange = dateRangeForPreset("today", initialDate);
  const [datePreset, setDatePreset] = useState<DateRangePreset>("today");
  const [from, setFrom] = useState(initialRange.from);
  const [to, setTo] = useState(initialRange.to);
  const [customFrom, setCustomFrom] = useState(initialRange.from);
  const [customTo, setCustomTo] = useState(initialRange.to);
  const [departmentId, setDepartmentId] = useState("");
  const [attendanceStatus, setAttendanceStatus] = useState("ALL");
  const [duties, setDuties] = useState<HrisDuty[]>([]);
  const [approvedLeaves, setApprovedLeaves] = useState<
    Awaited<ReturnType<typeof listLeaves>>
  >([]);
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
  const [correctionsOpen, setCorrectionsOpen] = useState(false);
  const closeCorrections = useCallback(() => setCorrectionsOpen(false), []);
  const [reviewReason, setReviewReason] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const busy = useRef(false);
  const generation = useRef(0);
  useAutoDismissNotice(message, () => setMessage(null));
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
      const [d, c, l] = await Promise.all([
        listDuties(q),
        listAttendanceCorrections(q),
        attendanceStatus === "ON_LEAVE" ? listLeaves(q) : Promise.resolve([]),
      ]);
      if (request !== generation.current) return;
      setDuties(d);
      setCorrections(c);
      setApprovedLeaves(l);
      setPage(1);
    } catch (e) {
      if (request === generation.current) setLoadError(error(e));
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }, [from, to, departmentId, attendanceStatus]);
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
  const profilesById = useMemo(
    () => new Map(staff.map((person) => [person.id, person])),
    [staff],
  );
  const profilesByAttendanceId = useMemo(
    () =>
      new Map(
        duties
          .filter((duty) => duty.attendance)
          .map((duty) => [duty.attendance!.id, profilesById.get(duty.staffId)]),
      ),
    [duties, profilesById],
  );
  const actorNames = useMemo(
    () => ({
      ...Object.fromEntries(
        staff
          .filter((profile) => profile.userId)
          .map((profile) => [
            profile.userId as string,
            `${profile.firstName} ${profile.lastName}`,
          ]),
      ),
      ...(currentActor ? { [currentActor.id]: currentActor.name } : {}),
    }),
    [staff, currentActor],
  );
  const isOnLeave = (duty: HrisDuty) =>
    approvedLeaves.some(
      (leave) =>
        leave.status === "APPROVED" &&
        leave.staffId === duty.staffId &&
        leave.from <= duty.date &&
        duty.date <= leave.to,
    );
  const matchesStatus = (duty: HrisDuty) => {
    if (attendanceStatus === "ALL") return true;
    if (attendanceStatus === "ON_LEAVE") return isOnLeave(duty);
    if (attendanceStatus === "LATE")
      return (duty.attendance?.lateMinutes ?? 0) > 0;
    if (attendanceStatus === "PRESENT") {
      return (
        duty.attendance?.outcome === "PRESENT" &&
        !((duty.attendance.lateMinutes ?? 0) > 0)
      );
    }
    if (attendanceStatus === "ABSENT")
      return duty.attendance?.outcome === "ABSENT";
    return true;
  };
  const visible = duties.filter((d) => !d.released && matchesStatus(d));
  const rows = visible.slice((page - 1) * pageSize, page * pageSize);
  const pendingCorrectionIds = new Set(
    corrections
      .filter((correction) => correction.status === "PENDING")
      .map((correction) => correction.attendanceId),
  );
  const closeReview = useCallback(() => {
    if (!busy.current) setReviewing(null);
  }, []);
  async function review(event: React.FormEvent) {
    event.preventDefault();
    if (!reviewing || busy.current) return;
    if (reviewing.decision === "REJECTED" && !reviewReason.trim()) {
      setReviewError("Enter a reason.");
      return;
    }
    busy.current = true;
    setReviewBusy(true);
    setReviewError(null);
    try {
      await reviewAttendanceCorrection(reviewing.id, {
        decision: reviewing.decision,
        ...(reviewReason.trim() ? { reason: reviewReason.trim() } : {}),
      });
      setReviewing(null);
      setMessage("Correction reviewed.");
      await load();
    } catch (e) {
      setReviewError(
        hrisErrorMessage(
          e,
          "The correction could not be reviewed. Check the request and try again.",
          "attendance correction review",
        ),
      );
    } finally {
      busy.current = false;
      setReviewBusy(false);
    }
  }
  const changeDatePreset = (preset: DateRangePreset) => {
    setDatePreset(preset);
    if (preset === "custom") return;
    const range = dateRangeForPreset(preset);
    setFrom(range.from);
    setTo(range.to);
    setCustomFrom(range.from);
    setCustomTo(range.to);
    setPage(1);
  };
  const applyCustomRange = () => {
    if (!customFrom || !customTo || customFrom > customTo) return;
    setFrom(customFrom);
    setTo(customTo);
    setPage(1);
  };
  const clearFilters = () => {
    const current = manilaToday();
    setDatePreset("today");
    setFrom(current);
    setTo(current);
    setCustomFrom(current);
    setCustomTo(current);
    setDepartmentId("");
    setAttendanceStatus("ALL");
    setPage(1);
  };
  const clearEnabled =
    datePreset !== "today" ||
    attendanceStatus !== "ALL" ||
    Boolean(departmentId) ||
    customFrom !== from ||
    customTo !== to;
  return (
    <section className="space-y-4">
      <HrisToolbarActions target={toolbarTarget}>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setCorrectionsOpen(true)}
        >
          Correction requests ({loading || loadError ? "—" : corrections.length}
          )
        </Button>
      </HrisToolbarActions>
      <Card>
        <HrisFilterControls
          datePreset={datePreset}
          from={from}
          to={to}
          customFrom={customFrom}
          customTo={customTo}
          onDatePresetChange={changeDatePreset}
          onCustomFromChange={setCustomFrom}
          onCustomToChange={setCustomTo}
          onApplyCustomRange={applyCustomRange}
          statusLabel="Attendance status"
          status={attendanceStatus}
          statusOptions={[
            { value: "ALL", label: "All" },
            { value: "PRESENT", label: "Present" },
            { value: "LATE", label: "Late" },
            { value: "ABSENT", label: "Absent" },
            { value: "ON_LEAVE", label: "On Leave" },
          ]}
          onStatusChange={(value) => {
            setAttendanceStatus(value);
            setPage(1);
          }}
          department={
            <Select
              aria-label="Department"
              value={departmentId}
              onChange={(e) => {
                setDepartmentId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          }
          onClear={clearFilters}
          clearEnabled={clearEnabled}
          loading={loading}
        >
          <Button
            variant="primary"
            className="justify-center"
            onClick={() => void load()}
            disabled={loading}
          >
            Refresh
          </Button>
        </HrisFilterControls>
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
      <Card>
        <Table
          label="Attendance"
          className="[&_tbody_td]:py-4"
          columns={[
            { width: 140 },
            ...(canReadStaff ? [{ width: 210 }] : []),
            { width: 190 },
            { width: 140 },
            { width: 140 },
            { width: 170, fixed: true },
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
                  <TableCell>{formatHrisDate(d.date)}</TableCell>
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
                    {d.kind === "SHIFT" &&
                      (canRecord || (canReadHistory && d.attendance)) && (
                        <div className="flex flex-wrap items-center gap-2">
                          {canRecord &&
                            (d.attendance &&
                            pendingCorrectionIds.has(d.attendance.id) ? (
                              <div className="space-y-1">
                                <StatusBadge tone="warning">
                                  Correction pending
                                </StatusBadge>
                                <p className="max-w-36 text-xs text-muted-foreground">
                                  Wait for review before requesting another.
                                </p>
                              </div>
                            ) : (
                              <ActionPill name={`attendance for ${d.date}`}>
                                <ActionButton
                                  action={
                                    d.attendance ? "correction" : "record"
                                  }
                                  size="sm"
                                  onClick={() => setSelected(d)}
                                  disabled={
                                    !d.startsAt ||
                                    Date.parse(d.startsAt) > Date.now()
                                  }
                                >
                                  {d.attendance
                                    ? "Request correction"
                                    : "Record"}
                                </ActionButton>
                              </ActionPill>
                            ))}
                          {canReadHistory && d.attendance && (
                            <AttendanceHistoryDialog
                              key={d.attendance.id}
                              attendanceId={d.attendance.id}
                              actorNames={actorNames}
                              canReadActors={canReadActors}
                              staffName={
                                canReadStaff ? staffName(d.staffId) : undefined
                              }
                            />
                          )}
                        </div>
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
      {correctionsOpen && !reviewing && (
        <Dialog
          title="Correction requests"
          description={`Attendance dates ${formatHrisDateRange(from, to)} · ${loading || loadError ? "—" : corrections.length} requests`}
          size="lg"
          onClose={closeCorrections}
          footer={
            <div className="flex justify-end">
              <Button variant="secondary" onClick={closeCorrections}>
                Close
              </Button>
            </div>
          }
        >
          <div className="space-y-3">
            {loading ? (
              <p className="py-4 text-sm text-muted-foreground">
                Loading correction requests…
              </p>
            ) : loadError ? (
              <p className="py-4 text-sm text-muted-foreground">
                Correction requests are unavailable.
              </p>
            ) : corrections.length ? (
              corrections.map((c) => {
                const profile = profilesByAttendanceId.get(c.attendanceId);
                const duty = duties.find(
                  (item) => item.attendance?.id === c.attendanceId,
                );
                const selfReview = isSelfReview(
                  c.requestedBy,
                  profile,
                  currentActor?.id,
                );
                return (
                  <details
                    key={c.id}
                    open
                    className="group overflow-hidden rounded-lg border border-border-soft bg-surface text-sm"
                  >
                    <summary className="flex cursor-pointer list-none items-center gap-3 p-3 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-primary/30 [&::-webkit-details-marker]:hidden">
                      <ChevronDown
                        size={16}
                        aria-hidden="true"
                        className="shrink-0 text-muted-foreground transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground">
                          {profile
                            ? `${profile.firstName} ${profile.lastName}`
                            : "Attendance correction"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {duty
                            ? `Attendance date · ${duty.date}`
                            : "Attendance details unavailable"}
                        </p>
                      </div>
                      <HrisStatus value={c.status} />
                    </summary>
                    <div className="space-y-3 border-t border-border-soft p-3">
                      <dl className="space-y-3">
                        <div>
                          <dt className="text-xs text-muted-foreground">
                            Requested reason:
                          </dt>
                          <dd className="mt-1 whitespace-pre-wrap wrap-anywhere text-foreground-soft">
                            {c.reason}
                          </dd>
                        </div>
                        {c.reviewReason && (
                          <div>
                            <dt className="text-xs text-muted-foreground">
                              {c.status === "REJECTED"
                                ? "Rejection reason:"
                                : "Review reason:"}
                            </dt>
                            <dd className="mt-1 whitespace-pre-wrap wrap-anywhere text-foreground-soft">
                              {c.reviewReason}
                            </dd>
                          </div>
                        )}
                      </dl>
                      {c.status === "PENDING" && selfReview && (
                        <p className="rounded-lg bg-background px-3 py-2 text-xs leading-5 text-muted-foreground">
                          This request needs a different authorized reviewer
                          because you submitted it or it concerns your own
                          attendance.
                        </p>
                      )}
                      {c.status === "PENDING" && !selfReview && (
                        <p className="text-xs text-muted-foreground">
                          Only one correction request can be pending per
                          attendance record.
                        </p>
                      )}
                      {canApprove && c.status === "PENDING" && !selfReview && (
                        <div className="flex justify-end gap-2">
                          {(["APPROVED", "REJECTED"] as const).map(
                            (decision) => (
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
                            ),
                          )}
                        </div>
                      )}
                    </div>
                  </details>
                );
              })
            ) : (
              <p className="py-4 text-sm text-muted-foreground">
                No correction requests.
              </p>
            )}
          </div>
        </Dialog>
      )}
      {selected && (
        <AttendanceDialog
          duty={selected}
          staffName={canReadStaff ? staffName(selected.staffId) : undefined}
          selfService={isOwnStaffProfile(
            profilesById.get(selected.staffId),
            currentActor?.id,
          )}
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
            <Field
              label={
                reviewing.decision === "REJECTED"
                  ? "Rejection reason"
                  : "Approval reason (optional)"
              }
              required={reviewing.decision === "REJECTED"}
            >
              <textarea
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm font-normal text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                required={reviewing.decision === "REJECTED"}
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
