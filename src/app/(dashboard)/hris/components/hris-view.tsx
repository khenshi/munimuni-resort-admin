"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Building2,
  BriefcaseBusiness,
  CalendarDays,
  Clock3,
} from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  StatusBadge,
  Tabs,
} from "@/components/ui";
import { ApiRequestError } from "@/lib/api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { StaffProfilesPanel } from "./staff-profiles-panel";
import { RostersPanel } from "./rosters-panel";
import { AttendancePanel } from "./attendance-panel";
import { LeavePanel } from "./leave-panel";
import {
  createDepartment,
  createJobTitle,
  createLeaveType,
  createShiftTemplate,
  listDepartments,
  listDepartmentManagers,
  listHrisUserOptions,
  listJobTitles,
  listLeaveTypes,
  listShiftTemplates,
  updateDepartment,
  updateDepartmentManager,
  updateJobTitle,
  updateLeaveType,
  updateShiftTemplate,
} from "@/lib/hris";
import type {
  CatalogInput,
  HrisCatalogItem,
  HrisDepartment,
  HrisShiftTemplate,
  HrisUserOption,
  ShiftTemplateInput,
} from "@/lib/hris";

const workflowTabs = [
  "Staff profiles",
  "Rosters",
  "Attendance",
  "Leave",
] as const;
const configurationTabs = [
  "Departments",
  "Job titles",
  "Leave types",
  "Shift templates",
] as const;

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "HRIS configuration could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to manage HRIS configuration.";
  if (error.status === 409)
    return "The configuration changed before your update completed. Reload and review the current values.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "HRIS is temporarily unavailable. Please try again later.";
  return error.requestId
    ? `${error.message} Request ID: ${error.requestId}`
    : error.message;
}

function isHrisAdministrator(role: string | undefined): boolean {
  return role === "SUPERADMIN" || role === "ADMIN" || role === "HR";
}

export function HrisView({
  initialTab = "Staff profiles",
}: {
  initialTab?: (typeof workflowTabs)[number] | "Configuration";
}) {
  const { user } = useAuth();
  const canRead =
    hasPermission(user, permissions.hrisRead) ||
    hasPermission(user, permissions.staffRead) ||
    hasPermission(user, permissions.hrisSchedule) ||
    hasPermission(user, permissions.hrisAttendance) ||
    hasPermission(user, permissions.hrisLeave);
  const canReadStaff = hasPermission(user, permissions.staffRead);
  const canSchedule = hasPermission(user, permissions.hrisSchedule);
  const canAttendance = hasPermission(user, permissions.hrisAttendance);
  const canApprove = hasPermission(user, permissions.hrisApprove);
  const canLeave = hasPermission(user, permissions.hrisLeave);
  const canConfigure =
    hasPermission(user, permissions.staffManage) &&
    isHrisAdministrator(user?.role);
  const [selectedTab, setSelectedTab] = useState<
    (typeof workflowTabs)[number] | "Configuration"
  >(initialTab);
  const [configurationTab, setConfigurationTab] =
    useState<(typeof configurationTabs)[number]>("Departments");
  const accessibleWorkflows = workflowTabs.filter((tab) => {
    if (tab === "Staff profiles") return canReadStaff;
    if (tab === "Rosters") return canSchedule;
    if (tab === "Attendance") return canAttendance;
    return canLeave;
  });
  const availableTabs = [...accessibleWorkflows, "Configuration"] as const;
  const activeTab = availableTabs.some((tab) => tab === selectedTab)
    ? selectedTab
    : availableTabs[0];
  const showingConfiguration = activeTab === "Configuration";
  const active = showingConfiguration ? configurationTab : activeTab;
  const [departments, setDepartments] = useState<HrisDepartment[]>([]);
  const [jobTitles, setJobTitles] = useState<HrisCatalogItem[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<HrisCatalogItem[]>([]);
  const [shiftTemplates, setShiftTemplates] = useState<HrisShiftTemplate[]>([]);
  const [users, setUsers] = useState<HrisUserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [departmentDialog, setDepartmentDialog] = useState<
    HrisDepartment | "new" | null
  >(null);
  const [catalogDialog, setCatalogDialog] = useState<{
    tab: "Job titles" | "Leave types";
    item: HrisCatalogItem | "new";
  } | null>(null);
  const [templateDialog, setTemplateDialog] = useState<
    HrisShiftTemplate | "new" | null
  >(null);
  const [managerDepartment, setManagerDepartment] =
    useState<HrisDepartment | null>(null);

  const load = useCallback(async () => {
    if (!canRead) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [
        nextDepartments,
        nextJobTitles,
        nextLeaveTypes,
        nextTemplates,
        userOptions,
      ] = await Promise.all([
        listDepartments(),
        listJobTitles(),
        listLeaveTypes(),
        listShiftTemplates(),
        canConfigure
          ? listHrisUserOptions({ page: 1, limit: 100 })
          : Promise.resolve(null),
      ]);
      setDepartments(nextDepartments);
      setJobTitles(nextJobTitles);
      setLeaveTypes(nextLeaveTypes);
      setShiftTemplates(nextTemplates);
      setUsers(userOptions?.data ?? []);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }, [canConfigure, canRead]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(action: () => Promise<unknown>, message: string) {
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(message);
      await load();
      return true;
    } catch (caught) {
      setError(errorMessage(caught));
      return false;
    }
  }

  if (!canRead)
    return (
      <Card>
        <EmptyState
          title="Access denied"
          description="Your account does not have permission to view HRIS configuration."
        />
      </Card>
    );

  return (
    <div>
      <PageHeader title="Human resources" />
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      {error && (
        <div
          role="alert"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      <Tabs
        tabs={[...availableTabs]}
        active={activeTab}
        onChange={(tab) => setSelectedTab(tab as typeof selectedTab)}
        ariaLabel="Human resources sections"
      />
      <div
        className={
          showingConfiguration
            ? "grid items-start gap-5 lg:grid-cols-[14rem_minmax(0,1fr)]"
            : ""
        }
      >
        {showingConfiguration && (
          <Card>
            <nav
              aria-label="HR configuration sections"
              className="grid gap-1 sm:grid-cols-2 lg:grid-cols-1"
            >
              {configurationTabs.map((section) => {
                const Icon =
                  section === "Departments"
                    ? Building2
                    : section === "Job titles"
                      ? BriefcaseBusiness
                      : section === "Leave types"
                        ? CalendarDays
                        : Clock3;
                const selected = active === section;
                return (
                  <button
                    key={section}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setConfigurationTab(section)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-[9px] px-3 py-2.5 text-left text-[13px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30 ${selected ? "bg-primary-soft font-semibold text-primary" : "text-foreground-soft hover:bg-background"}`}
                  >
                    <Icon
                      aria-hidden="true"
                      size={16}
                      strokeWidth={selected ? 2 : 1.5}
                    />
                    {section}
                  </button>
                );
              })}
            </nav>
          </Card>
        )}
        <div className="min-w-0">
          {active === "Staff profiles" ? (
            canReadStaff ? (
              <StaffProfilesPanel
                departments={departments}
                jobTitles={jobTitles}
                users={users}
                canManage={canConfigure}
              />
            ) : (
              <Card>
                <EmptyState
                  title="Access denied"
                  description="Your account does not have permission to view staff profiles."
                />
              </Card>
            )
          ) : active === "Rosters" ? (
            canSchedule ? (
              <RostersPanel
                departments={departments}
                templates={shiftTemplates}
                canManage={canSchedule}
              />
            ) : (
              <Card>
                <EmptyState
                  title="Access denied"
                  description="Your account does not have permission to manage HRIS rosters."
                />
              </Card>
            )
          ) : active === "Attendance" ? (
            canAttendance ? (
              <AttendancePanel
                departments={departments}
                canRecord={canAttendance}
                canApprove={canApprove}
              />
            ) : (
              <Card>
                <EmptyState
                  title="Access denied"
                  description="Your account does not have permission to manage attendance."
                />
              </Card>
            )
          ) : active === "Leave" ? (
            canLeave ? (
              <LeavePanel
                departments={departments}
                leaveTypes={leaveTypes}
                canManage={canLeave}
                canApprove={canApprove}
              />
            ) : (
              <Card>
                <EmptyState
                  title="Access denied"
                  description="Your account does not have permission to manage leave."
                />
              </Card>
            )
          ) : loading ? (
            <Card>
              <p
                role="status"
                className="py-16 text-center text-sm text-muted-foreground"
              >
                Loading HRIS configuration…
              </p>
            </Card>
          ) : active === "Departments" ? (
            <DepartmentPanel
              departments={departments}
              canConfigure={canConfigure}
              onAdd={() => setDepartmentDialog("new")}
              onEdit={setDepartmentDialog}
              onManagers={setManagerDepartment}
            />
          ) : active === "Job titles" ? (
            <CatalogPanel
              title="Job titles"
              items={jobTitles}
              canConfigure={canConfigure}
              onAdd={() => setCatalogDialog({ tab: "Job titles", item: "new" })}
              onEdit={(item) => setCatalogDialog({ tab: "Job titles", item })}
            />
          ) : active === "Leave types" ? (
            <CatalogPanel
              title="Leave types"
              items={leaveTypes}
              canConfigure={canConfigure}
              onAdd={() =>
                setCatalogDialog({ tab: "Leave types", item: "new" })
              }
              onEdit={(item) => setCatalogDialog({ tab: "Leave types", item })}
            />
          ) : (
            <TemplatePanel
              items={shiftTemplates}
              canConfigure={canConfigure}
              onAdd={() => setTemplateDialog("new")}
              onEdit={setTemplateDialog}
            />
          )}
        </div>
      </div>
      {departmentDialog && (
        <DepartmentDialog
          item={departmentDialog}
          onClose={() => setDepartmentDialog(null)}
          onSave={async (input) => {
            const saved = await save(
              () =>
                departmentDialog === "new"
                  ? createDepartment(input)
                  : updateDepartment(departmentDialog.id, input),
              departmentDialog === "new"
                ? "Department created."
                : "Department updated.",
            );
            if (saved) setDepartmentDialog(null);
            return saved;
          }}
        />
      )}
      {catalogDialog && (
        <CatalogDialog
          title={
            catalogDialog.tab === "Job titles" ? "job title" : "leave type"
          }
          item={catalogDialog.item}
          onClose={() => setCatalogDialog(null)}
          onSave={async (input) => {
            const jobTitle = catalogDialog.tab === "Job titles";
            const saved = await save(
              () => {
                if (catalogDialog.item === "new")
                  return jobTitle
                    ? createJobTitle(input)
                    : createLeaveType(input);
                return jobTitle
                  ? updateJobTitle(catalogDialog.item.id, input)
                  : updateLeaveType(catalogDialog.item.id, input);
              },
              `${catalogDialog.tab.slice(0, -1)} ${catalogDialog.item === "new" ? "created" : "updated"}.`,
            );
            if (saved) setCatalogDialog(null);
            return saved;
          }}
        />
      )}
      {templateDialog && (
        <ShiftTemplateDialog
          item={templateDialog}
          onClose={() => setTemplateDialog(null)}
          onSave={async (input) => {
            const saved = await save(
              () =>
                templateDialog === "new"
                  ? createShiftTemplate(input)
                  : updateShiftTemplate(templateDialog.id, input),
              templateDialog === "new"
                ? "Shift template created."
                : "Shift template updated.",
            );
            if (saved) setTemplateDialog(null);
            return saved;
          }}
        />
      )}
      {managerDepartment && (
        <DepartmentManagersDialog
          department={managerDepartment}
          users={users}
          onClose={() => setManagerDepartment(null)}
          onSave={(userId, assigned) =>
            save(
              () =>
                updateDepartmentManager(managerDepartment.id, userId, assigned),
              assigned
                ? "Department manager assigned."
                : "Department manager removed.",
            )
          }
        />
      )}
    </div>
  );
}

function DepartmentPanel({
  departments,
  canConfigure,
  onAdd,
  onEdit,
  onManagers,
}: {
  departments: HrisDepartment[];
  canConfigure: boolean;
  onAdd: () => void;
  onEdit: (item: HrisDepartment) => void;
  onManagers: (item: HrisDepartment) => void;
}) {
  return (
    <Card
      title="Departments"
      action={
        canConfigure ? (
          <Button size="sm" onClick={onAdd}>
            Add department
          </Button>
        ) : undefined
      }
    >
      {departments.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-180 text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="px-3 py-3">Department</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Housekeeping</th>
                {canConfigure && (
                  <th className="px-3 py-3 text-right">Actions</th>
                )}
              </tr>
            </thead>
            <tbody>
              {departments.map((department) => (
                <tr
                  key={department.id}
                  className="border-b border-border-soft last:border-0"
                >
                  <td className="px-3 py-3 font-medium">{department.name}</td>
                  <td className="px-3 py-3">
                    <StatusBadge
                      tone={department.active ? "success" : "neutral"}
                    >
                      {department.active ? "Active" : "Inactive"}
                    </StatusBadge>
                  </td>
                  <td className="px-3 py-3">
                    {department.housekeepingEnabled ? "Enabled" : "Disabled"}
                  </td>
                  {canConfigure && (
                    <td className="px-3 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onManagers(department)}
                        >
                          Managers
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => onEdit(department)}
                        >
                          Edit
                        </Button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No departments configured"
          description="Create a department before creating staff profiles."
        />
      )}
    </Card>
  );
}

function CatalogPanel({
  title,
  items,
  canConfigure,
  onAdd,
  onEdit,
}: {
  title: string;
  items: HrisCatalogItem[];
  canConfigure: boolean;
  onAdd: () => void;
  onEdit: (item: HrisCatalogItem) => void;
}) {
  return (
    <Card
      title={title}
      action={
        canConfigure ? (
          <Button size="sm" onClick={onAdd}>
            Add {title.slice(0, -1)}
          </Button>
        ) : undefined
      }
    >
      {items.length ? (
        <ul className="divide-y divide-border-soft">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-xs text-muted-foreground">
                  <StatusBadge tone={item.active ? "success" : "neutral"}>
                    {item.active ? "Active" : "Inactive"}
                  </StatusBadge>
                </p>
              </div>
              {canConfigure && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => onEdit(item)}
                >
                  Edit
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title={`No ${title.toLowerCase()} configured`}
          description="Add an entry to make it available for your team."
        />
      )}
    </Card>
  );
}

function TemplatePanel({
  items,
  canConfigure,
  onAdd,
  onEdit,
}: {
  items: HrisShiftTemplate[];
  canConfigure: boolean;
  onAdd: () => void;
  onEdit: (item: HrisShiftTemplate) => void;
}) {
  return (
    <Card
      title="Shift templates"
      action={
        canConfigure ? (
          <Button size="sm" onClick={onAdd}>
            Add shift template
          </Button>
        ) : undefined
      }
    >
      {items.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-180 text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th className="px-3 py-3">Template</th>
                <th className="px-3 py-3">Hours</th>
                <th className="px-3 py-3">Status</th>
                {canConfigure && (
                  <th className="px-3 py-3 text-right">Action</th>
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-border-soft last:border-0"
                >
                  <td className="px-3 py-3 font-medium">{item.name}</td>
                  <td className="px-3 py-3">
                    {item.startTime}–{item.endTime}
                    {item.overnight ? " · Overnight" : ""}
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge tone={item.active ? "success" : "neutral"}>
                      {item.active ? "Active" : "Inactive"}
                    </StatusBadge>
                  </td>
                  {canConfigure && (
                    <td className="px-3 py-3 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onEdit(item)}
                      >
                        Edit
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          title="No shift templates configured"
          description="Create a template before roster planning begins."
        />
      )}
    </Card>
  );
}

function DepartmentDialog({
  item,
  onClose,
  onSave,
}: {
  item: HrisDepartment | "new";
  onClose: () => void;
  onSave: (input: {
    name: string;
    active: boolean;
    housekeepingEnabled: boolean;
  }) => Promise<boolean>;
}) {
  const [name, setName] = useState(item === "new" ? "" : item.name);
  const [active, setActive] = useState(item === "new" ? true : item.active);
  const [housekeepingEnabled, setHousekeepingEnabled] = useState(
    item === "new" ? false : item.housekeepingEnabled,
  );
  return (
    <Dialog
      title={item === "new" ? "Add department" : "Edit department"}
      onClose={onClose}
    >
      <SimpleForm
        submitLabel={item === "new" ? "Create department" : "Save department"}
        onClose={onClose}
        onSubmit={() =>
          onSave({ name: name.trim(), active, housekeepingEnabled })
        }
      >
        <Field label="Name" required>
          <Input
            autoFocus
            value={name}
            maxLength={100}
            required
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Toggle
          label="Active"
          checked={active}
          onChange={setActive}
          help="Inactive departments cannot supply eligible staff."
        />
        <Toggle
          label="Housekeeping enabled"
          checked={housekeepingEnabled}
          onChange={setHousekeepingEnabled}
          help="Active staff in this department can be assigned cleaning tasks."
        />
      </SimpleForm>
    </Dialog>
  );
}

function CatalogDialog({
  title,
  item,
  onClose,
  onSave,
}: {
  title: string;
  item: HrisCatalogItem | "new";
  onClose: () => void;
  onSave: (input: CatalogInput) => Promise<boolean>;
}) {
  const [name, setName] = useState(item === "new" ? "" : item.name);
  const [active, setActive] = useState(item === "new" ? true : item.active);
  return (
    <Dialog
      title={item === "new" ? `Add ${title}` : `Edit ${title}`}
      onClose={onClose}
    >
      <SimpleForm
        submitLabel={item === "new" ? `Create ${title}` : `Save ${title}`}
        onClose={onClose}
        onSubmit={() => onSave({ name: name.trim(), active })}
      >
        <Field label="Name" required>
          <Input
            autoFocus
            value={name}
            maxLength={100}
            required
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <Toggle
          label="Active"
          checked={active}
          onChange={setActive}
          help="Inactive entries remain historical but cannot be selected for new HRIS records."
        />
      </SimpleForm>
    </Dialog>
  );
}

function ShiftTemplateDialog({
  item,
  onClose,
  onSave,
}: {
  item: HrisShiftTemplate | "new";
  onClose: () => void;
  onSave: (input: ShiftTemplateInput) => Promise<boolean>;
}) {
  const [name, setName] = useState(item === "new" ? "" : item.name);
  const [startTime, setStartTime] = useState(
    item === "new" ? "08:00" : item.startTime,
  );
  const [endTime, setEndTime] = useState(
    item === "new" ? "17:00" : item.endTime,
  );
  const [overnight, setOvernight] = useState(
    item === "new" ? false : item.overnight,
  );
  const [active, setActive] = useState(item === "new" ? true : item.active);
  return (
    <Dialog
      title={item === "new" ? "Add shift template" : "Edit shift template"}
      onClose={onClose}
    >
      <SimpleForm
        submitLabel={item === "new" ? "Create template" : "Save template"}
        onClose={onClose}
        onSubmit={() =>
          onSave({ name: name.trim(), startTime, endTime, overnight, active })
        }
      >
        <Field label="Name" required>
          <Input
            autoFocus
            value={name}
            maxLength={100}
            required
            onChange={(event) => setName(event.target.value)}
          />
        </Field>
        <p className="text-xs text-muted-foreground">
          Times use the Manila 24-hour clock.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start time" required>
            <Input
              type="time"
              value={startTime}
              required
              onChange={(event) => setStartTime(event.target.value)}
            />
          </Field>
          <Field label="End time" required>
            <Input
              type="time"
              value={endTime}
              required
              onChange={(event) => setEndTime(event.target.value)}
            />
          </Field>
        </div>
        <Toggle
          label="Overnight shift"
          checked={overnight}
          onChange={setOvernight}
          help="Use when this shift ends on the next Manila date."
        />
        <Toggle
          label="Active"
          checked={active}
          onChange={setActive}
          help="Inactive templates cannot be used for new roster entries."
        />
      </SimpleForm>
    </Dialog>
  );
}

function DepartmentManagersDialog({
  department,
  users,
  onClose,
  onSave,
}: {
  department: HrisDepartment;
  users: HrisUserOption[];
  onClose: () => void;
  onSave: (userId: string, assigned: boolean) => Promise<boolean>;
}) {
  const [managerIds, setManagerIds] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  useEffect(() => {
    void listDepartmentManagers(department.id).then(
      (items) => setManagerIds(items.map((item) => item.userId)),
      (failure: unknown) => setError(errorMessage(failure)),
    );
  }, [department.id]);
  const managers = users.filter(
    (user) => user.role === "MANAGER" && user.status === "ACTIVE",
  );
  return (
    <Dialog
      title={`${department.name} managers`}
      description="Assign active manager accounts to scope their operational HRIS access."
      onClose={onClose}
    >
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : managerIds === null ? (
        <p role="status" className="text-sm text-muted-foreground">
          Loading department managers…
        </p>
      ) : managers.length ? (
        <ul className="divide-y divide-border-soft">
          {managers.map((user) => {
            const assigned = managerIds.includes(user.id);
            const busy = saving === user.id;
            return (
              <li
                key={user.id}
                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <p className="font-medium">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {user.email} ·{" "}
                    {user.staffId ? "Linked profile" : "No linked profile"}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant={assigned ? "secondary" : "primary"}
                  disabled={busy}
                  onClick={async () => {
                    setSaving(user.id);
                    const saved = await onSave(user.id, !assigned);
                    if (saved)
                      setManagerIds((current) =>
                        current
                          ? !assigned
                            ? [...current, user.id]
                            : current.filter((id) => id !== user.id)
                          : current,
                      );
                    setSaving(null);
                  }}
                >
                  {busy ? "Saving…" : assigned ? "Remove" : "Assign"}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState
          title="No active manager accounts"
          description="Create and activate a MANAGER account before assigning department scope."
        />
      )}
      <div className="mt-5 flex justify-end">
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      </div>
    </Dialog>
  );
}

function Toggle({
  label,
  checked,
  onChange,
  help,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  help: string;
}) {
  return (
    <label className="block rounded-lg border border-border-soft p-3">
      <span className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
        />
        {label}
      </span>
      <span className="mt-1 block text-xs text-muted-foreground">{help}</span>
    </label>
  );
}

function SimpleForm({
  submitLabel,
  onClose,
  onSubmit,
  children,
}: {
  submitLabel: string;
  onClose: () => void;
  onSubmit: () => Promise<boolean>;
  children: ReactNode;
}) {
  const [saving, setSaving] = useState(false);
  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        try {
          await onSubmit();
        } finally {
          setSaving(false);
        }
      }}
    >
      {children}
      <div className="flex justify-end gap-2 border-t border-border pt-5">
        <Button
          type="button"
          variant="secondary"
          disabled={saving}
          onClick={onClose}
        >
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
