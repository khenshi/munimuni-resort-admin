"use client";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import {
  ActionPill,
  ActionButton,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  TruncatedText,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  Select,
  StatusBadge,
  Tabs,
} from "@/components/ui";
import { RosterWeek } from "./roster-week";
import { RosterEntryDialog } from "./roster-entry-dialog";
import {
  rosterHours,
  rosterAddDays as addDays,
  moveRosterEntry,
} from "./roster-time";
import {
  useBeforeUnloadWarning,
  useNavigationGuard,
} from "@/components/layout/navigation-guard";
import {
  listRosters,
  listStaffProfiles,
  publishRoster,
  saveRoster,
} from "@/lib/hris";
import {
  hrisErrorMessage,
  isHrisConcurrencyConflict,
} from "@/lib/hris/error-messages";
import type {
  HrisDepartment,
  HrisRoster,
  HrisShiftTemplate,
  RosterEntry,
  StaffProfile,
} from "@/lib/hris";

function monday(value: string) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}
function today() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
function errorMessage(error: unknown, fallback: string) {
  return hrisErrorMessage(error, fallback, "roster");
}
type Editor = {
  index?: number;
  entry?: RosterEntry;
  staffId?: string;
  date?: string;
  departmentId?: string;
};

const ALL_DEPARTMENTS = "all";
type DepartmentFilter = typeof ALL_DEPARTMENTS | string;

type OverviewRoster = {
  department: HrisDepartment;
  roster: HrisRoster | null;
  staff: StaffProfile[];
  entries: RosterEntry[];
};

type DisplayedEntry = {
  entry: RosterEntry;
  departmentId: string;
  index: number;
};

async function listAllStaffProfiles(departmentId: string) {
  const first = await listStaffProfiles({
    departmentId,
    status: "ACTIVE",
    page: 1,
    limit: 100,
  });
  const totalPages = first.pagination?.totalPages ?? 1;
  if (totalPages <= 1) return first.data;
  const remaining = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, index) =>
      listStaffProfiles({
        departmentId,
        status: "ACTIVE",
        page: index + 2,
        limit: first.pagination?.limit ?? 100,
      }),
    ),
  );
  return [first.data, ...remaining.map((page) => page.data)].flat();
}

export function RostersPanel({
  departments,
  templates,
  canManage,
}: {
  departments: HrisDepartment[];
  templates: HrisShiftTemplate[];
  canManage: boolean;
}) {
  const { registerNavigationGuard } = useNavigationGuard();
  const weekInputId = useId();
  const [view, setView] = useState("Week");
  const [departmentId, setDepartmentId] =
    useState<DepartmentFilter>(ALL_DEPARTMENTS);
  const [weekStart, setWeekStart] = useState(() => monday(today()));
  const [roster, setRoster] = useState<HrisRoster | null>(null);
  const [entries, setEntries] = useState<RosterEntry[]>([]);
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [overview, setOverview] = useState<OverviewRoster[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const busy = useRef(false);
  const latest = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [pending, setPending] = useState<{
    departmentId: DepartmentFilter;
    weekStart: string;
    refresh?: boolean;
  } | null>(null);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const pendingLeave = useRef<(() => void) | null>(null);
  const activeDepartments = useMemo(
    () => departments.filter((department) => department.active),
    [departments],
  );
  const overviewMode =
    departmentId === ALL_DEPARTMENTS && activeDepartments.length !== 1;
  const displayedOverview = overviewMode;
  const effectiveDepartmentId =
    departmentId === ALL_DEPARTMENTS && activeDepartments.length === 1
      ? activeDepartments[0].id
      : departmentId === ALL_DEPARTMENTS
        ? null
        : departmentId;
  const displayedEntryRecords: DisplayedEntry[] = displayedOverview
    ? overview.flatMap((item) =>
        item.entries.map((entry, index) => ({
          entry,
          departmentId: item.department.id,
          index,
        })),
      )
    : entries.map((entry, index) => ({
        entry,
        departmentId: effectiveDepartmentId ?? "",
        index,
      }));
  const displayedEntries = displayedEntryRecords.map((item) => item.entry);
  const displayedStaff = displayedOverview
    ? overview.flatMap((item) => item.staff)
    : staff;
  const departmentNameByStaffId = displayedOverview
    ? Object.fromEntries(
        overview.flatMap((item) => [
          ...item.staff.map((person) => [person.id, item.department.name]),
          ...(item.roster?.draft.map((entry) => [
            entry.staffId,
            item.department.name,
          ]) ?? []),
        ]),
      )
    : undefined;
  const departmentIdByStaffId = displayedOverview
    ? Object.fromEntries(
        overview.flatMap((item) => [
          ...item.staff.map((person) => [person.id, item.department.id]),
          ...item.entries.map((entry) => [entry.staffId, item.department.id]),
        ]),
      )
    : undefined;
  const overviewDirty = overview.some(
    (item) =>
      JSON.stringify(item.entries) !==
      JSON.stringify(item.roster?.draft ?? []),
  );
  const dirty = displayedOverview
    ? overviewDirty
    : JSON.stringify(entries) !== JSON.stringify(roster?.draft ?? []);
  const unpublished = displayedOverview
    ? overview.some(
        (item) =>
          item.roster && item.roster.publishedVersion !== item.roster.version,
      )
    : Boolean(roster && roster.publishedVersion !== roster.version);
  const hasOutstandingChanges = dirty;
  const editable =
    canManage &&
    Boolean(
      (displayedOverview && activeDepartments.length > 0) ||
        effectiveDepartmentId,
    ) &&
    !loading &&
    !loadFailed &&
    !saving;
  const published = Boolean(
    roster && roster.publishedVersion === roster.version,
  );
  const canPublish = displayedOverview
    ? overview.some(
        (item) =>
          Boolean(item.roster) || item.entries.length > 0,
      )
    : Boolean(roster || entries.length);
  const editorStaff =
    displayedOverview && editor?.departmentId
      ? overview.find((item) => item.department.id === editor.departmentId)
          ?.staff ?? []
      : displayedStaff;
  const requestLeave = useCallback(
    (continueNavigation: () => void) => {
      if (saving || pendingLeave.current) return;
      pendingLeave.current = continueNavigation;
      setLeaveDialogOpen(true);
    },
    [saving],
  );
  useEffect(
    () =>
      registerNavigationGuard({
        shouldBlock: () => saving || hasOutstandingChanges,
        onNavigationAttempt: requestLeave,
      }),
    [hasOutstandingChanges, registerNavigationGuard, requestLeave, saving],
  );
  useBeforeUnloadWarning(saving || hasOutstandingChanges);
  const load = useCallback(async () => {
    const request = ++latest.current;
    setLoading(true);
    setLoadFailed(false);
    setError(null);
    setNotice(null);
    try {
      if (departmentId === ALL_DEPARTMENTS) {
        const loaded = await Promise.all(
          activeDepartments.map(async (department) => {
            const [found, people] = await Promise.all([
              listRosters({
                from: weekStart,
                to: addDays(weekStart, 6),
                departmentId: department.id,
              }),
              listAllStaffProfiles(department.id),
            ]);
            return {
              department,
              roster:
                found.find(
                  (item) =>
                    item.departmentId === department.id &&
                    item.weekStart === weekStart,
                ) ?? null,
              staff: people,
              entries: [],
            } satisfies OverviewRoster;
          }),
        );
        if (request !== latest.current) return;
        const withEntries = loaded.map((item) => ({
          ...item,
          entries: item.roster?.draft ?? [],
        }));
        setOverview(withEntries);
        if (withEntries.length === 1) {
          setRoster(withEntries[0].roster);
          setEntries(withEntries[0].entries);
          setStaff(withEntries[0].staff);
        } else {
          setRoster(null);
          setEntries([]);
          setStaff([]);
        }
      } else {
        const [found, people] = await Promise.all([
          listRosters({
            from: weekStart,
            to: addDays(weekStart, 6),
            departmentId,
          }),
          listAllStaffProfiles(departmentId),
        ]);
        if (request !== latest.current) return;
        const current =
          found.find(
            (item) =>
              item.departmentId === departmentId &&
              item.weekStart === weekStart,
          ) ?? null;
        setRoster(current);
        setEntries(current?.draft ?? []);
        setStaff(people);
      }
    } catch (caught) {
      if (request === latest.current) {
        setLoadFailed(true);
        setError(
          errorMessage(
            caught,
            "The roster could not be loaded. Check the department and week, then try again.",
          ),
        );
      }
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [activeDepartments, departmentId, weekStart]);
  useEffect(() => {
    void load();
  }, [load]);
  function navigate(next: {
    departmentId: DepartmentFilter;
    weekStart: string;
    refresh?: boolean;
  }) {
    if (saving) return;
    if (
      !next.refresh &&
      next.departmentId === departmentId &&
      next.weekStart === weekStart
    )
      return;
    if (dirty) {
      setPending(next);
      return;
    }
    applyNavigation(next);
  }
  function applyNavigation(next: {
    departmentId: DepartmentFilter;
    weekStart: string;
    refresh?: boolean;
  }) {
    setEditor(null);
    setPending(null);
    if (next.refresh) void load();
    else {
      setDepartmentId(next.departmentId);
      setWeekStart(next.weekStart);
    }
  }
  function departmentForStaff(staffId: string) {
    return displayedOverview
      ? departmentIdByStaffId?.[staffId]
      : (effectiveDepartmentId ?? undefined);
  }
  function applyEntry(
    entry: RosterEntry,
    index?: number,
    targetDepartmentId?: string,
  ) {
    if (!editable) return "This roster is unavailable for editing.";
    const targetDepartment =
      targetDepartmentId ?? departmentForStaff(entry.staffId);
    if (!targetDepartment) return "The staff member's department is unavailable.";
    const currentEntries = displayedOverview
      ? overview.find((item) => item.department.id === targetDepartment)
          ?.entries ?? []
      : entries;
    if (
      currentEntries.some(
        (existing, i) =>
          i !== index &&
          existing.staffId === entry.staffId &&
          existing.date === entry.date,
      )
    )
      return "This staff member already has a duty on that date. Edit it or choose another day.";
    const nextEntries =
      index === undefined
        ? [...currentEntries, entry]
        : currentEntries.map((item, i) => (i === index ? entry : item));
    if (displayedOverview)
      setOverview((current) =>
        current.map((item) =>
          item.department.id === targetDepartment
            ? { ...item, entries: nextEntries }
            : item,
        ),
      );
    else setEntries(nextEntries);
    setError(null);
    setNotice(null);
    return null;
  }
  function move(index: number, staffId: string, date: string) {
    const record = displayedEntryRecords[index];
    const targetDepartment = departmentForStaff(staffId);
    const targetStaff = displayedOverview
      ? overview.find((item) => item.department.id === targetDepartment)?.staff
      : staff;
    if (
      !editable ||
      !record ||
      !targetDepartment ||
      targetDepartment !== record.departmentId ||
      !targetStaff?.some((person) => person.id === staffId)
    )
      return;
    if (date < weekStart || date > addDays(weekStart, 6)) return;
    const failure = applyEntry(
      moveRosterEntry(record.entry, staffId, date),
      record.index,
      record.departmentId,
    );
    if (failure) setError(failure);
  }
  function remove(index: number) {
    if (!editable) return;
    const record = displayedEntryRecords[index];
    if (!record) return;
    if (displayedOverview)
      setOverview((current) =>
        current.map((item) =>
          item.department.id === record.departmentId
            ? {
                ...item,
                entries: item.entries.filter((_, i) => i !== record.index),
              }
            : item,
        ),
      );
    else setEntries((current) => current.filter((_, i) => i !== record.index));
    setNotice(null);
    setError(null);
  }
  function editDisplayed(index: number) {
    const record = displayedEntryRecords[index];
    if (!record) return;
    setEditor({
      index: record.index,
      entry: record.entry,
      departmentId: record.departmentId,
    });
  }
  function removeEditorEntry() {
    if (
      !editable ||
      !editor?.entry ||
      editor.index === undefined ||
      !editor.departmentId
    )
      return;
    if (displayedOverview)
      setOverview((current) =>
        current.map((item) =>
          item.department.id === editor.departmentId
            ? {
                ...item,
                entries: item.entries.filter((_, i) => i !== editor.index),
              }
            : item,
        ),
      );
    else setEntries((current) => current.filter((_, i) => i !== editor.index));
    setEditor(null);
    setNotice(null);
    setError(null);
  }
  function addDisplayed(staffId: string, date: string) {
    const targetDepartment = departmentForStaff(staffId);
    if (targetDepartment)
      setEditor({ staffId, date, departmentId: targetDepartment });
  }
  async function persist(publish: boolean) {
    if (!editable || busy.current) return false;
    if (!displayedOverview && !roster && !entries.length) return false;
    if (displayedOverview && !dirty && !publish) return false;
    busy.current = true;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      if (displayedOverview) {
        const working = new Map(
          overview.map((item) => [item.department.id, item]),
        );
        for (const item of overview) {
          const current = working.get(item.department.id) ?? item;
          if (
            JSON.stringify(current.entries) ===
            JSON.stringify(current.roster?.draft ?? [])
          )
            continue;
          const saved = await saveRoster({
            departmentId: current.department.id,
            weekStart,
            version: current.roster?.version ?? 0,
            entries: current.entries,
          });
          const updated = { ...current, roster: saved, entries: saved.draft };
          working.set(current.department.id, updated);
          setOverview((loaded) =>
            loaded.map((entry) =>
              entry.department.id === current.department.id ? updated : entry,
            ),
          );
        }
        if (publish) {
          for (const item of working.values()) {
            if (
              !item.roster ||
              item.roster.publishedVersion === item.roster.version
            )
              continue;
            const live = await publishRoster(item.roster.id, {
              version: item.roster.version,
            });
            const updated = { ...item, roster: live, entries: live.draft };
            working.set(item.department.id, updated);
            setOverview((loaded) =>
              loaded.map((entry) =>
                entry.department.id === item.department.id ? updated : entry,
              ),
            );
          }
        }
        setNotice(publish ? "Published to staff." : "Draft saved.");
        return true;
      }
      let saved = roster;
      if (dirty || !saved) {
        const next = await saveRoster({
          departmentId: effectiveDepartmentId!,
          weekStart,
          version: roster?.version ?? 0,
          entries,
        });
        saved = next;
        setRoster(saved);
        setEntries(saved.draft);
      }
      if (publish && saved) {
        const live = await publishRoster(saved.id, { version: saved.version });
        setRoster(live);
        setEntries(live.draft);
        setNotice("Published to staff.");
      } else setNotice("Draft saved.");
      return true;
    } catch (caught) {
      if (isHrisConcurrencyConflict(caught)) await load();
      setError(
        errorMessage(
          caught,
          publish
            ? "The roster could not be published. Review the entries and try again."
            : "The roster draft could not be saved. Review the entries and try again.",
        ),
      );
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  async function saveAndContinue(publish = false) {
    if (leaving || (!pendingLeave.current && !pending)) return;
    setLeaving(true);
    if (await persist(publish)) {
      const continueNavigation = pendingLeave.current;
      pendingLeave.current = null;
      setLeaveDialogOpen(false);
      if (pending) applyNavigation(pending);
      else continueNavigation?.();
    }
    setLeaving(false);
  }
  function keepEditing() {
    if (leaving) return;
    pendingLeave.current = null;
    setLeaveDialogOpen(false);
  }
  function discardChanges() {
    if (displayedOverview)
      setOverview((current) =>
        current.map((item) => ({
          ...item,
          entries: item.roster?.draft ?? [],
        })),
      );
    else setEntries(roster?.draft ?? []);
    setError(null);
    setNotice(null);
  }
  return (
    <section>
      <Card
        title="Weekly schedule"
        className="[&>header]:flex-wrap"
        action={
          canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={!editable || !dirty}
                title="Save without making changes visible to staff"
                onClick={() => void persist(false)}
              >
                Save draft
              </Button>
              <Button
                size="sm"
                disabled={
                  !editable ||
                  !canPublish ||
                  (!dirty && !unpublished)
                }
                loading={saving}
                title="Save current changes and publish them to staff"
                onClick={() => void persist(true)}
              >
                Publish
              </Button>
            </div>
          ) : undefined
        }
      >
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-[minmax(160px,220px)_auto]">
            <Field label="Department">
              <Select
                value={departmentId}
                disabled={saving}
                onChange={(event) =>
                  navigate({ departmentId: event.target.value, weekStart })
                }
              >
                <option value={ALL_DEPARTMENTS}>All departments</option>
                {activeDepartments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </Field>
            <div>
              <label
                htmlFor={weekInputId}
                className="mb-1.5 block text-[12.5px] font-semibold text-foreground-soft"
              >
                Week of
              </label>
              <div className="flex items-center gap-1.5">
                <Button
                  size="icon"
                  variant="secondary"
                  disabled={saving}
                  aria-label="Previous week"
                  onClick={() =>
                    navigate({
                      departmentId,
                      weekStart: addDays(weekStart, -7),
                    })
                  }
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </Button>
                <Input
                  id={weekInputId}
                  type="date"
                  value={weekStart}
                  disabled={saving}
                  className="w-40"
                  onChange={(event) => {
                    if (event.target.value)
                      navigate({
                        departmentId,
                        weekStart: monday(event.target.value),
                      });
                  }}
                />
                <Button
                  size="icon"
                  variant="secondary"
                  disabled={saving}
                  aria-label="Next week"
                  onClick={() =>
                    navigate({ departmentId, weekStart: addDays(weekStart, 7) })
                  }
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </Button>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              className="h-9"
              disabled={saving || loading}
              onClick={() =>
                navigate({ departmentId, weekStart, refresh: true })
              }
            >
              Refresh
            </Button>
            {canManage && (
              <Button
                size="sm"
                className="h-9"
                variant="secondary"
                disabled={!editable || !displayedStaff.length}
                onClick={() => setEditor({})}
              >
                <Plus size={14} aria-hidden="true" />
                Add duty
              </Button>
            )}
          </div>
        </div>
        {error && (
          <p
            role="alert"
            className="mb-4 rounded-lg border border-destructive/30 bg-destructive-soft px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="sr-only">
            {notice}
          </p>
        )}
        {overviewMode && !loading && !loadFailed && (
          <p className="mb-4 rounded-lg border border-border-soft bg-surface-soft px-3 py-2 text-sm text-muted-foreground">
            Changes made here are saved and published separately for each
            department.
          </p>
        )}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <StatusBadge
              tone={
                dirty
                  ? "warning"
                  : overviewMode
                    ? unpublished
                      ? "warning"
                      : "neutral"
                    : published
                      ? "success"
                      : "neutral"
              }
            >
              {overviewMode
                ? unpublished
                  ? "Unpublished drafts"
                  : "Overview"
                : dirty
                  ? "Unsaved changes"
                  : published
                    ? "Published"
                    : roster?.publishedVersion
                      ? "Unpublished changes"
                      : "Draft"}
            </StatusBadge>
            <span className="text-xs text-muted-foreground">Manila time</span>
          </div>
          <div className="[&>div]:mb-0">
            <Tabs
              tabs={["Week", "List"]}
              active={view}
              onChange={setView}
              ariaLabel="Roster view"
            />
          </div>
        </div>
        {loading ? (
          <div
            role="status"
            className="py-12 text-center text-sm text-muted-foreground"
          >
            Loading roster…
          </div>
        ) : loadFailed ? (
          <EmptyState
            title="Roster unavailable"
            description="Refresh to try again."
          />
        ) : view === "Week" ? (
          <RosterWeek
            weekStart={weekStart}
            entries={displayedEntries}
            staff={displayedStaff}
            departmentNameByStaffId={departmentNameByStaffId}
            onEdit={
              editable
                ? editDisplayed
                : undefined
            }
            onAdd={
              editable
                ? addDisplayed
                : undefined
            }
            onMove={editable ? move : undefined}
            canMoveTo={
              editable && displayedOverview
                ? (index, targetStaffId) => {
                    const source = displayedEntryRecords[index];
                    return Boolean(
                      source &&
                        departmentIdByStaffId?.[targetStaffId] ===
                          source.departmentId,
                    );
                  }
                : undefined
            }
          />
        ) : (
          <Table
            label="Roster entries"
            columns={[
              { width: 230 },
              ...(overviewMode ? [{ width: 170 }] : []),
              { width: 140 },
              { width: 120 },
              { width: 170 },
              ...(canManage
                ? [{ width: 104, fixed: true }]
                : []),
            ]}
          >
            <TableHeader>
              <TableRow>
                <TableHead>Staff</TableHead>
                {overviewMode && <TableHead>Department</TableHead>}
                <TableHead>Date</TableHead>
                <TableHead>Duty</TableHead>
                <TableHead>Hours</TableHead>
                {canManage && (
                  <TableHead sticky>Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {displayedEntries.length ? (
                displayedEntries.map((entry, index) => (
                  <TableRow key={`${entry.staffId}-${entry.date}-${index}`}>
                    <TableCell>
                      <TruncatedText>
                        {displayedStaff.find((p) => p.id === entry.staffId)
                          ?.firstName ?? entry.staffId}{" "}
                        {displayedStaff.find((p) => p.id === entry.staffId)
                          ?.lastName ?? ""}
                      </TruncatedText>
                    </TableCell>
                    {overviewMode && (
                      <TableCell>
                        {departmentNameByStaffId?.[entry.staffId] ??
                          "Unknown department"}
                      </TableCell>
                    )}
                    <TableCell>{entry.date}</TableCell>
                    <TableCell>
                      {entry.kind === "DAY_OFF" ? "Day off" : "Shift"}
                    </TableCell>
                    <TableCell>{rosterHours(entry)}</TableCell>
                    {canManage && (
                      <TableCell sticky>
                        <ActionPill>
                          <ActionButton
                            action="edit"
                            disabled={!editable}
                            onClick={() => editDisplayed(index)}
                          >
                            Edit
                          </ActionButton>
                          <ActionButton
                            action="remove"
                            disabled={!editable}
                            onClick={() => remove(index)}
                          >
                            Remove
                          </ActionButton>
                        </ActionPill>
                      </TableCell>
                    )}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={
                      (canManage ? 5 : 4) + (overviewMode ? 1 : 0)
                    }
                    className="py-8 text-center text-muted-foreground"
                  >
                    No duties this week
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        )}
      </Card>
      {editor && (
        <RosterEntryDialog
          staff={editorStaff}
          templates={templates}
          weekStart={weekStart}
          initial={editor}
          onClose={() => setEditor(null)}
          onApply={(entry) =>
            applyEntry(entry, editor.index, editor.departmentId)
          }
          onDelete={removeEditorEntry}
        />
      )}
      {pending && (
        <Dialog
          title="Unsaved roster changes"
          onClose={() => {
            if (!leaving) setPending(null);
          }}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                disabled={leaving}
                variant="secondary"
                onClick={() => setPending(null)}
              >
                Keep editing
              </Button>
              <Button
                disabled={leaving}
                variant="danger"
                onClick={() => applyNavigation(pending)}
              >
                Discard changes
              </Button>
              <Button
                variant="secondary"
                loading={leaving}
                onClick={() => void saveAndContinue()}
              >
                Save draft and leave
              </Button>
              <Button
                disabled={leaving}
                onClick={() => void saveAndContinue(true)}
              >
                Publish and leave
              </Button>
            </div>
          }
        >
          <p className="text-sm text-muted-foreground">
            Save a private draft, publish the schedule to staff, or discard your
            unsaved edits.
          </p>
        </Dialog>
      )}
      {leaveDialogOpen && (
        <Dialog
          title="Unsaved roster changes"
          onClose={keepEditing}
          footer={
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                disabled={leaving}
                onClick={keepEditing}
              >
                Keep editing
              </Button>
              <Button
                variant="danger"
                disabled={leaving}
                onClick={() => {
                  const continueNavigation = pendingLeave.current;
                  pendingLeave.current = null;
                  discardChanges();
                  setLeaveDialogOpen(false);
                  continueNavigation?.();
                }}
              >
                Discard changes
              </Button>
              <Button
                variant="secondary"
                loading={leaving}
                onClick={() => void saveAndContinue()}
              >
                Save draft and leave
              </Button>
              <Button
                disabled={leaving}
                onClick={() => void saveAndContinue(true)}
              >
                Publish and leave
              </Button>
            </div>
          }
        >
          <p className="text-sm text-muted-foreground">
            Save a private draft, publish the schedule to staff, or discard your
            unsaved edits.
          </p>
        </Dialog>
      )}
    </section>
  );
}
