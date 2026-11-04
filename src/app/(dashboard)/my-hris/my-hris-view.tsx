"use client";
import {
  TablePagination,
  DEFAULT_PAGE_SIZE,
  StatusBadge,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Tabs,
  ActionButton,
} from "@/components/ui";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock3,
} from "lucide-react";
import { HrisStatus, hrisLabel } from "../hris/components/hris-status";
import { AttendanceDialog } from "../hris/components/attendance-dialog";
import { LeavePanel } from "../hris/components/leave-panel";
import { useAutoDismissNotice } from "../hris/components/use-auto-dismiss-notice";
import { ApiRequestError } from "@/lib/api";
import {
  getMyProfile,
  getMySummary,
  listMyAttendanceCorrections,
  listMyDuties,
  listMyLeaves,
} from "@/lib/hris";
import type {
  AttendanceCorrection,
  HrisDuty,
  HrisLeave,
  HrisSummary,
  StaffProfile,
} from "@/lib/hris";

function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
function errorMessage(error: unknown) {
  if (!(error instanceof ApiRequestError))
    return "Your HRIS information could not be loaded.";
  if (error.status === 403 || error.status === 404)
    return "Your account is not linked to an active staff profile.";
  return error.message;
}
function addDays(value: string, count: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}
function weekRange(value: string) {
  const day = new Date(`${value}T00:00:00Z`).getUTCDay();
  const from = addDays(value, -(day === 0 ? 6 : day - 1));
  return { from, to: addDays(from, 6) };
}
function minutes(value: number) {
  return `${Math.floor(value / 60)}h ${value % 60}m`;
}

export function MyHrisView() {
  const [range, setRange] = useState(() => weekRange(today()));
  const [view, setView] = useState("Week");
  const { from, to } = range;
  const validRange = Boolean(from && to && from <= to);
  const latestRequest = useRef(0);
  const [profile, setProfile] = useState<StaffProfile | null>(null);
  const [summary, setSummary] = useState<HrisSummary | null>(null);
  const [duties, setDuties] = useState<HrisDuty[]>([]);
  const [leaves, setLeaves] = useState<HrisLeave[]>([]);
  const [corrections, setCorrections] = useState<AttendanceCorrection[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [correctionDuty, setCorrectionDuty] = useState<HrisDuty | null>(null);
  useAutoDismissNotice(notice, () => setNotice(null));
  const load = useCallback(async () => {
    const request = ++latestRequest.current;
    if (!from || !to || from > to) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [
        nextProfile,
        nextSummary,
        nextDuties,
        nextCorrections,
        nextLeaves,
      ] = await Promise.all([
        getMyProfile(),
        getMySummary({ from, to }),
        listMyDuties({ from, to }),
        listMyAttendanceCorrections({ from, to }),
        listMyLeaves({ from, to }),
      ]);
      if (request !== latestRequest.current) return;
      setProfile(nextProfile);
      setSummary(nextSummary);
      setDuties(nextDuties);
      setCorrections(nextCorrections);
      setLeaves(nextLeaves);
      setPage(1);
    } catch (caught) {
      if (request === latestRequest.current) setError(errorMessage(caught));
    } finally {
      if (request === latestRequest.current) setLoading(false);
    }
  }, [from, to]);
  useEffect(() => {
    void load();
  }, [load]);
  const now = Date.now();
  const nextShift =
    validRange && !loading
      ? duties
          .filter(
            (duty) =>
              duty.kind === "SHIFT" &&
              !duty.released &&
              duty.startsAt &&
              duty.endsAt &&
              new Date(duty.endsAt).getTime() > now,
          )
          .sort(
            (a, b) =>
              new Date(a.startsAt!).getTime() - new Date(b.startsAt!).getTime(),
          )[0]
      : undefined;
  const toolbar = (
    <div className="mb-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="secondary"
              aria-label="Previous week"
              onClick={() => setRange(weekRange(addDays(from || today(), -7)))}
            >
              <ChevronLeft size={16} aria-hidden="true" />
            </Button>
            <Button
              size="icon"
              variant="secondary"
              aria-label="Next week"
              onClick={() => setRange(weekRange(addDays(from || today(), 7)))}
            >
              <ChevronRight size={16} aria-hidden="true" />
            </Button>
          </div>
          <p className="text-sm font-semibold tabular-nums">
            {validRange
              ? `${displayDate(from)} – ${displayDate(to)}`
              : "Select a date range"}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            size="sm"
            className="h-9"
            variant="secondary"
            onClick={() => setRange(weekRange(today()))}
          >
            Today
          </Button>
          <div className="[&>div]:mb-0">
            <Tabs
              tabs={["Week", "List"]}
              active={view}
              ariaLabel="Schedule view"
              onChange={(next) => {
                setView(next);
                if (next === "Week") setRange(weekRange(from || today()));
              }}
            />
          </div>
        </div>
      </div>
      {view === "List" && (
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <Field label="From">
            <Input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) =>
                setRange((current) => ({
                  ...current,
                  from: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="To">
            <Input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) =>
                setRange((current) => ({ ...current, to: event.target.value }))
              }
            />
          </Field>
        </div>
      )}
      {!validRange && (
        <p role="alert" className="text-xs text-destructive">
          Choose a start date and an end date on or after it.
        </p>
      )}
    </div>
  );
  return (
    <div className="space-y-6">
      <PageHeader
        title="My schedule"
        description={
          profile ? `${profile.firstName} ${profile.lastName}` : undefined
        }
        meta={
          profile ? (
            <>
              <span className="text-xs text-muted-foreground">
                {profile.employeeNumber} · {hrisLabel(profile.employmentType)}
              </span>
              <HrisStatus value={profile.status} />
            </>
          ) : undefined
        }
      >
        <Button
          size="sm"
          variant="secondary"
          loading={loading}
          disabled={!validRange}
          onClick={() => void load()}
        >
          Refresh
        </Button>
      </PageHeader>
      {notice && (
        <p
          role="status"
          className="rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      {error ? (
        <Card>
          {toolbar}
          <EmptyState title="Schedule unavailable" description={error} />
          <div className="pb-6 text-center">
            <Button
              variant="secondary"
              disabled={!validRange}
              onClick={() => void load()}
            >
              Retry
            </Button>
          </div>
        </Card>
      ) : (
        <>
          <PublishedDuties
            duties={validRange ? duties : []}
            corrections={corrections}
            loading={loading}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            toolbar={toolbar}
            highlight={
              nextShift ? (
                <ShiftHighlight
                  duty={nextShift}
                  current={new Date(nextShift.startsAt!).getTime() <= now}
                />
              ) : undefined
            }
            calendar={
              view === "Week" ? (
                <ScheduleWeek
                  from={from}
                  duties={duties}
                  approvedLeaves={leaves.filter(
                    (leave) => leave.status === "APPROVED",
                  )}
                  loading={loading}
                />
              ) : undefined
            }
            validRange={validRange}
            onRequestCorrection={setCorrectionDuty}
          />
          {!loading && validRange && summary && (
            <details className="group rounded-xl border border-border bg-surface shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl px-[18px] py-4 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30 [&::-webkit-details-marker]:hidden">
                Attendance totals{" "}
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className="text-muted-foreground transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none"
                />
              </summary>
              <div className="border-t border-border-soft p-[18px]">
                <p className="mb-5 text-xs text-muted-foreground">
                  {displayDate(from)}
                  {from !== to ? ` – ${displayDate(to)}` : ""}
                </p>
                <div className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
                  <Metric label="Scheduled shifts" value={summary.scheduled} />
                  <Metric label="Present" value={summary.present} />
                  <Metric label="Awaiting attendance" value={summary.pending} />
                  <Metric label="Days off" value={summary.dayOffs} />
                  <Metric label="Leave days" value={summary.leaveDays} />
                  <Metric
                    label="Hours worked"
                    value={minutes(summary.workedMinutes)}
                  />
                  <Metric
                    label="Late time"
                    value={minutes(summary.lateMinutes)}
                  />
                  <Metric
                    label="Undertime"
                    value={minutes(summary.undertimeMinutes)}
                  />
                </div>
              </div>
            </details>
          )}
          {!loading && validRange && (
            <section aria-label="Your leave requests" className="mt-6">
              <h2 className="mb-3 text-lg font-semibold">
                Your leave requests
              </h2>
              <LeavePanel
                departments={[]}
                canManage
                canApprove={false}
                selfService
              />
            </section>
          )}
          {!loading && validRange && (
            <section
              aria-label="Your attendance correction requests"
              className="mt-6"
            >
              <h2 className="mb-3 text-lg font-semibold">
                Your correction requests
              </h2>
              {corrections.length ? (
                <div className="space-y-3">
                  {corrections.map((correction) => {
                    const duty = duties.find(
                      (item) => item.attendance?.id === correction.attendanceId,
                    );
                    return (
                      <article
                        key={correction.id}
                        className="rounded-xl border border-border bg-surface p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h3 className="font-semibold">
                            {duty
                              ? displayDate(duty.date)
                              : "Attendance correction"}
                          </h3>
                          <StatusBadge
                            tone={
                              correction.status === "APPROVED"
                                ? "success"
                                : correction.status === "REJECTED"
                                  ? "danger"
                                  : "warning"
                            }
                          >
                            {hrisLabel(correction.status)}
                          </StatusBadge>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm text-foreground-soft">
                          Your reason: {correction.reason}
                        </p>
                        {correction.reviewReason && (
                          <p className="mt-2 whitespace-pre-wrap wrap-anywhere text-sm text-foreground-soft">
                            {correction.status === "REJECTED"
                              ? "Reviewer’s reason:"
                              : "Reviewer’s note:"}{" "}
                            {correction.reviewReason}
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-xl border border-border bg-surface px-4 py-6 text-sm text-muted-foreground">
                  No correction requests for this week.
                </p>
              )}
            </section>
          )}
          {correctionDuty && (
            <AttendanceDialog
              duty={correctionDuty}
              selfService
              onClose={() => setCorrectionDuty(null)}
              onSaved={(message) => {
                setCorrectionDuty(null);
                setError(null);
                setNotice(message);
                void load();
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function ShiftHighlight({
  duty,
  current,
}: {
  duty: HrisDuty;
  current: boolean;
}) {
  return (
    <section
      aria-label={current ? "Current shift" : "Next shift"}
      className="mb-5 grid gap-4 rounded-lg border border-primary/15 bg-primary-soft p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
    >
      <div>
        <p className="mb-2 text-xs font-semibold text-primary">
          {current ? "Current shift" : "Next shift in this range"}
        </p>
        <p className="flex min-w-0 flex-wrap items-center gap-2 text-xl font-semibold tracking-[-0.02em] text-foreground tabular-nums wrap-anywhere">
          <Clock3 size={19} aria-hidden="true" className="text-primary" />
          {hours(duty)}
        </p>
        {endsNextDay(duty) && (
          <p className="mt-1 text-xs text-foreground-soft">Ends next day</p>
        )}
      </div>
      <div className="flex items-center gap-2 text-sm text-foreground-soft">
        <CalendarDays size={16} aria-hidden="true" />
        <span>{displayDate(duty.date)}</span>
      </div>
    </section>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums">{value}</p>
    </div>
  );
}

const dateFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  month: "short",
  day: "numeric",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Manila",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const manilaDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function displayDate(value: string) {
  return dateFormat.format(new Date(`${value}T00:00:00+08:00`));
}
function hours(duty: HrisDuty) {
  return duty.startsAt
    ? `${timeFormat.format(new Date(duty.startsAt))}–${duty.endsAt ? timeFormat.format(new Date(duty.endsAt)) : "—"}`
    : "—";
}
function endsNextDay(duty: HrisDuty) {
  return Boolean(
    duty.startsAt &&
    duty.endsAt &&
    manilaDay.format(new Date(duty.startsAt)) !==
      manilaDay.format(new Date(duty.endsAt)),
  );
}

function PublishedDuties({
  duties,
  corrections,
  loading,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  toolbar,
  highlight,
  calendar,
  validRange,
  onRequestCorrection,
}: {
  toolbar: ReactNode;
  highlight?: ReactNode;
  calendar?: ReactNode;
  validRange: boolean;
  duties: HrisDuty[];
  corrections: AttendanceCorrection[];
  loading: boolean;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onRequestCorrection: (duty: HrisDuty) => void;
}) {
  const visible = duties.slice((page - 1) * pageSize, page * pageSize);
  const pendingCorrectionIds = new Set(
    corrections
      .filter((correction) => correction.status === "PENDING")
      .map((correction) => correction.attendanceId),
  );
  return (
    <Card title="Your schedule">
      {toolbar}
      {highlight}
      {calendar ? (
        calendar
      ) : !loading && !duties.length ? (
        <EmptyState
          icon={CalendarDays}
          title={
            !validRange ? "Select a date range" : "No duties in this range"
          }
          description={
            !validRange
              ? "Your schedule will appear once both dates are valid."
              : "Only published duties for your linked staff profile appear here."
          }
        />
      ) : (
        <>
          {loading && (
            <p role="status" className="sr-only">
              Loading published duties…
            </p>
          )}
          <Table
            label="Published duties"
            aria-busy={loading}
            columns={[
              { width: 140 },
              { width: 180 },
              { width: 190 },
              { width: 160 },
              { width: 150, fixed: true },
            ]}
          >
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Duty</TableHead>
                <TableHead>Hours</TableHead>
                <TableHead>Attendance</TableHead>
                <TableHead sticky>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading
                ? Array.from({ length: pageSize }, (_, index) => (
                    <TableRow key={index} aria-hidden="true">
                      {Array.from({ length: 5 }, (_, column) => (
                        <TableCell key={column}>
                          <span className="block h-4 w-2/3 animate-pulse rounded bg-background motion-reduce:animate-none" />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))
                : visible.map((duty) => {
                    return (
                      <TableRow key={duty.id}>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {displayDate(duty.date)}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap items-center gap-2">
                            <HrisStatus value={duty.kind} />
                            {duty.released && (
                              <StatusBadge>Released</StatusBadge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <p className="whitespace-nowrap tabular-nums">
                            {hours(duty)}
                          </p>
                          {endsNextDay(duty) && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              Ends next day
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <HrisStatus
                            value={
                              duty.attendance?.outcome ?? duty.attendanceState
                            }
                          />
                        </TableCell>
                        <TableCell sticky>
                          {duty.attendance &&
                          pendingCorrectionIds.has(duty.attendance.id) ? (
                            <div className="space-y-1">
                              <StatusBadge tone="warning">
                                Correction pending
                              </StatusBadge>
                              <p className="max-w-36 text-xs text-muted-foreground">
                                Wait for review before requesting another.
                              </p>
                            </div>
                          ) : duty.attendance ? (
                            <ActionButton
                              action="correction"
                              iconOnly
                              aria-label="Request correction"
                              size="sm"
                              onClick={() => onRequestCorrection(duty)}
                            />
                          ) : null}
                        </TableCell>
                      </TableRow>
                    );
                  })}
            </TableBody>
          </Table>
        </>
      )}
      {!calendar && !loading && validRange && (
        <TablePagination
          page={page}
          pageSize={pageSize}
          totalPages={Math.ceil(duties.length / pageSize)}
          total={duties.length}
          count={visible.length}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
        />
      )}
    </Card>
  );
}

function ScheduleWeek({
  from,
  duties,
  approvedLeaves,
  loading,
}: {
  from: string;
  duties: HrisDuty[];
  approvedLeaves: HrisLeave[];
  loading: boolean;
}) {
  const days = Array.from({ length: 7 }, (_, index) => addDays(from, index));
  return (
    <section aria-label="Weekly schedule" aria-busy={loading}>
      {loading && (
        <p role="status" className="sr-only">
          Loading published duties…
        </p>
      )}
      <ol className="grid gap-2 xl:grid-cols-7">
        {days.map((date) => {
          const isToday = date === today();
          const entries = duties.filter((duty) => duty.date === date);
          const isApprovedLeave = approvedLeaves.some(
            (leave) => leave.from <= date && date <= leave.to,
          );
          return (
            <li
              key={date}
              aria-label={displayDate(date)}
              aria-current={isToday ? "date" : undefined}
              className={`grid min-w-0 grid-cols-[76px_minmax(0,1fr)] rounded-lg border xl:block xl:min-h-48 ${isToday ? "border-primary/40 bg-primary-soft/30" : "border-border bg-surface"}`}
            >
              <div
                className={`border-r px-3 py-3 xl:border-r-0 xl:border-b ${isToday ? "border-primary/20" : "border-border-soft"}`}
              >
                <p className="text-xs text-muted-foreground">
                  {new Intl.DateTimeFormat("en-US", {
                    weekday: "short",
                    timeZone: "Asia/Manila",
                  }).format(new Date(`${date}T00:00:00+08:00`))}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <time
                    dateTime={date}
                    className={`text-lg font-semibold tabular-nums ${isToday ? "text-primary" : "text-foreground"}`}
                  >
                    {Number(date.slice(-2))}
                  </time>
                  {isToday && (
                    <span className="text-[10px] font-medium text-primary">
                      Today
                    </span>
                  )}
                </div>
              </div>
              <div className="min-w-0 space-y-2 p-3">
                {isApprovedLeave && (
                  <div className="flex min-h-16 min-w-0 items-center justify-center gap-2 rounded-md border border-success-border bg-success-soft px-3 py-2.5">
                    <CircleCheck
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 text-success"
                    />
                    <span className="text-xs font-semibold uppercase tracking-wide text-success">
                      Approved Leave
                    </span>
                  </div>
                )}
                {loading ? (
                  <span
                    aria-hidden="true"
                    className="block h-14 animate-pulse rounded bg-background motion-reduce:animate-none"
                  />
                ) : entries.length ? (
                  entries.map((duty) => (
                    <div
                      key={duty.id}
                      className={`min-w-0 space-y-2 rounded-md border p-2.5 ${duty.released ? "border-border bg-background" : duty.kind === "SHIFT" ? "border-primary/20 bg-primary-soft" : "border-border bg-background"}`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <HrisStatus value={duty.kind} />
                        {duty.released && <StatusBadge>Released</StatusBadge>}
                      </div>
                      {duty.startsAt && (
                        <p className="min-w-0 text-[13px] font-semibold tabular-nums wrap-anywhere">
                          {hours(duty)}
                        </p>
                      )}
                      {endsNextDay(duty) && (
                        <p className="text-[11px] text-muted-foreground">
                          Ends next day
                        </p>
                      )}
                      {!duty.released && duty.kind === "SHIFT" && (
                        <div className="flex min-w-0 flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="text-muted-foreground">
                            Attendance
                          </span>
                          <HrisStatus
                            value={
                              duty.attendance?.outcome ?? duty.attendanceState
                            }
                          />
                        </div>
                      )}
                    </div>
                  ))
                ) : !isApprovedLeave ? (
                  <p className="py-2 text-xs text-muted-foreground">
                    No published duty
                  </p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ol>
      {!loading && !duties.length && (
        <p className="mt-4 text-xs text-muted-foreground">
          No published duties this week. Roster entries appear after your team
          saves and publishes them.
        </p>
      )}
    </section>
  );
}
