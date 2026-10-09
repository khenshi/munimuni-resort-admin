"use client";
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
  EmptyState,
  Field,
  Input,
  Select,
  StatusBadge,
  Tabs,
} from "@/components/ui";

import { useCallback, useEffect, useMemo, useState } from "react";

import { RosterWeek } from "./roster-week";
import { rosterHours } from "./roster-time";
import { ApiRequestError } from "@/lib/api";
import {
  listRosters,
  listStaffProfiles,
  publishRoster,
  saveRoster,
} from "@/lib/hris";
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
function addDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
function errorMessage(error: unknown) {
  if (!(error instanceof ApiRequestError))
    return "Roster data could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to manage this roster.";
  if (error.status === 409)
    return "The roster changed before your update completed. Current values were reloaded.";
  return error.message;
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
  const [view, setView] = useState("Week");
  const [departmentId, setDepartmentId] = useState("");
  const [weekStart, setWeekStart] = useState(() =>
    monday(new Date().toISOString().slice(0, 10)),
  );
  const [roster, setRoster] = useState<HrisRoster | null>(null);
  const [entries, setEntries] = useState<RosterEntry[]>([]);
  const [staff, setStaff] = useState<StaffProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [staffId, setStaffId] = useState("");
  const [date, setDate] = useState(weekStart);
  const [kind, setKind] = useState<"SHIFT" | "DAY_OFF">("SHIFT");
  const [templateId, setTemplateId] = useState("");
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("17:00");
  const activeDepartments = departments.filter((item) => item.active);
  const selectedTemplate = useMemo(
    () => templates.find((item) => item.id === templateId),
    [templateId, templates],
  );
  const load = useCallback(async () => {
    if (!departmentId) {
      setRoster(null);
      setEntries([]);
      setStaff([]);
      return;
    }
    setLoading(true);
    setLoadFailed(false);
    setError(null);
    try {
      const [found, people] = await Promise.all([
        listRosters({
          from: weekStart,
          to: addDays(weekStart, 6),
          departmentId,
        }),
        listStaffProfiles({
          departmentId,
          status: "ACTIVE",
          page: 1,
          limit: 100,
        }),
      ]);
      const current =
        found.find(
          (item) =>
            item.departmentId === departmentId && item.weekStart === weekStart,
        ) ?? null;
      setRoster(current);
      setEntries(current?.draft ?? []);
      setStaff(people.data);
    } catch (caught) {
      setLoadFailed(true);
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [departmentId, weekStart]);
  useEffect(() => {
    void load();
  }, [load]);
  function addEntry() {
    if (!staffId) {
      setError("Select an active staff profile.");
      return;
    }
    if (date < weekStart || date > addDays(weekStart, 6)) {
      setError("Choose a date within the selected Monday-to-Sunday week.");
      return;
    }
    if (kind === "DAY_OFF")
      setEntries((current) => [...current, { staffId, date, kind }]);
    else {
      const template = selectedTemplate;
      const endDate = template?.overnight ? addDays(date, 1) : date;
      setEntries((current) => [
        ...current,
        {
          staffId,
          date,
          kind,
          startsAt: `${date}T${template?.startTime ?? startTime}:00+08:00`,
          endsAt: `${endDate}T${template?.endTime ?? endTime}:00+08:00`,
          ...(template ? { templateId: template.id } : {}),
        },
      ]);
    }
    setError(null);
  }
  async function save() {
    if (!departmentId) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await saveRoster({
        departmentId,
        weekStart,
        version: roster?.version ?? 0,
        entries,
      });
      setRoster(saved);
      setEntries(saved.draft);
      setNotice("Roster draft saved.");
    } catch (caught) {
      setError(errorMessage(caught));
      if (caught instanceof ApiRequestError && caught.status === 409)
        await load();
    } finally {
      setSaving(false);
    }
  }
  async function publish() {
    if (!roster) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await publishRoster(roster.id, { version: roster.version });
      setRoster(saved);
      setEntries(saved.draft);
      setNotice("Roster published. Staff can now receive its duties.");
    } catch (caught) {
      setError(errorMessage(caught));
      if (caught instanceof ApiRequestError && caught.status === 409)
        await load();
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className="space-y-4">
      <Card title="Weekly roster">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
          <Field label="Department" required>
            <Select
              value={departmentId}
              onChange={(event) => setDepartmentId(event.target.value)}
            >
              <option value="">Select department</option>
              {activeDepartments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Week starting Monday" required>
            <Input
              type="date"
              value={weekStart}
              onChange={(event) => {
                if (!event.target.value) return;
                setWeekStart(monday(event.target.value));
                setDate(monday(event.target.value));
              }}
            />
          </Field>
          <div className="flex items-end">
            <Button
              variant="secondary"
              onClick={() => void load()}
              disabled={!departmentId || loading}
            >
              Refresh
            </Button>
          </div>
        </div>
      </Card>
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      {!departmentId && (
        <Card>
          <EmptyState
            title="Choose a department to plan its week"
            description="Select a department above to load the current draft and active staff."
          />
        </Card>
      )}
      {departmentId && (
        <Card
          title="Roster draft"
          className="[&>header]:flex-wrap"
          action={
            canManage ? (
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={saving || loading || loadFailed}
                  onClick={() => void save()}
                >
                  Save draft
                </Button>
                <Button
                  size="sm"
                  disabled={saving || loading || loadFailed || !roster}
                  onClick={() => void publish()}
                >
                  Publish saved draft
                </Button>
              </div>
            ) : undefined
          }
        >
          {loading ? (
            <p
              role="status"
              className="py-12 text-center text-sm text-muted-foreground"
            >
              Loading roster…
            </p>
          ) : loadFailed ? (
            <EmptyState
              title="Roster could not be loaded"
              description="Refresh this department and week to try again."
            />
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>
                    {roster ? `Draft v${roster.version}` : "New draft"}
                  </span>
                  <StatusBadge
                    tone={roster?.publishedVersion ? "success" : "neutral"}
                  >
                    {roster?.publishedVersion
                      ? `Published v${roster.publishedVersion}`
                      : "Not published"}
                  </StatusBadge>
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
              {view === "Week" && (staff.length > 0 || entries.length > 0) ? (
                <RosterWeek
                  weekStart={weekStart}
                  entries={entries}
                  staff={staff}
                  onRemove={
                    canManage && !saving
                      ? (index) =>
                          setEntries((current) =>
                            current.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          )
                      : undefined
                  }
                />
              ) : view === "List" && entries.length > 0 ? (
                <div className="min-w-0">
                  <Table
                    label="Roster entries"
                    columns={[
                      { width: 250 },
                      { width: 140 },
                      { width: 120 },
                      { width: 180 },
                      ...(canManage ? [{ width: 60, fixed: true }] : []),
                    ]}
                  >
                    <TableHeader>
                      <TableRow>
                        <TableHead>Staff</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Duty</TableHead>
                        <TableHead>Hours (Manila)</TableHead>
                        {canManage && <TableHead sticky>Action</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {entries.map((entry, index) => (
                        <TableRow
                          key={`${entry.staffId}-${entry.date}-${index}`}
                        >
                          <TableCell>
                            <TruncatedText>
                              {staff.find(
                                (person) => person.id === entry.staffId,
                              )?.firstName ?? entry.staffId}{" "}
                              {staff.find(
                                (person) => person.id === entry.staffId,
                              )?.lastName ?? ""}
                            </TruncatedText>
                          </TableCell>
                          <TableCell>{entry.date}</TableCell>
                          <TableCell>
                            {entry.kind === "DAY_OFF" ? "Day off" : "Shift"}
                          </TableCell>
                          <TableCell>{rosterHours(entry)}</TableCell>
                          {canManage && (
                            <TableCell sticky>
                              <ActionPill>
                                <ActionButton
                                  action="remove"
                                  size="sm"
                                  disabled={saving}
                                  onClick={() =>
                                    setEntries((current) =>
                                      current.filter(
                                        (_, itemIndex) => itemIndex !== index,
                                      ),
                                    )
                                  }
                                >
                                  Remove
                                </ActionButton>
                              </ActionPill>
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              ) : null}
              {!entries.length && (
                <EmptyState
                  title="No roster entries"
                  description={
                    canManage
                      ? "Add an active staff member, a shift, or a day off below."
                      : "No draft entries are available."
                  }
                />
              )}
              {canManage && (
                <div className="mt-5 border-t border-border pt-5">
                  <h4 className="text-sm font-semibold">Add a roster entry</h4>
                  <p className="mt-1 mb-4 text-xs text-muted-foreground">
                    Entries stay in this draft until you save. Publish the saved
                    draft when it is ready for staff.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <Field label="Staff" required>
                      <Select
                        value={staffId}
                        onChange={(event) => setStaffId(event.target.value)}
                      >
                        <option value="">Select active staff</option>
                        {staff.map((person) => (
                          <option key={person.id} value={person.id}>
                            {person.firstName} {person.lastName} ·{" "}
                            {person.employeeNumber}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Date" required>
                      <Input
                        type="date"
                        min={weekStart}
                        max={addDays(weekStart, 6)}
                        value={date}
                        onChange={(event) => setDate(event.target.value)}
                      />
                    </Field>
                    <Field label="Duty" required>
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
                        <Field label="Shift template">
                          <Select
                            value={templateId}
                            onChange={(event) => {
                              setTemplateId(event.target.value);
                              const template = templates.find(
                                (item) => item.id === event.target.value,
                              );
                              if (template) {
                                setStartTime(template.startTime);
                                setEndTime(template.endTime);
                              }
                            }}
                          >
                            <option value="">Custom times</option>
                            {templates
                              .filter((item) => item.active)
                              .map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.name} · {item.startTime}–{item.endTime}
                                </option>
                              ))}
                          </Select>
                        </Field>
                        <Field label="Start time" required>
                          <Input
                            type="time"
                            value={startTime}
                            onChange={(event) =>
                              setStartTime(event.target.value)
                            }
                          />
                        </Field>
                        <Field label="End time" required>
                          <Input
                            type="time"
                            value={endTime}
                            onChange={(event) => setEndTime(event.target.value)}
                          />
                        </Field>
                      </>
                    )}
                    <div className="flex justify-end border-t border-border-soft pt-4 sm:col-span-2 lg:col-span-3">
                      <Button
                        type="button"
                        onClick={addEntry}
                        disabled={saving || !staffId}
                      >
                        Add to draft
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </Card>
      )}
    </section>
  );
}
