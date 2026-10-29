"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { useNavigationGuard } from "@/components/layout/navigation-guard";
import {
  ActionButton,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  TablePagination,
  Tabs,
  DEFAULT_PAGE_SIZE,
} from "@/components/ui";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { StaffProfilesPanel } from "./staff-profiles-panel";
import { RostersPanel } from "./rosters-panel";
import { AttendancePanel } from "./attendance-panel";
import { LeavePanel } from "./leave-panel";
import { formatShiftTime } from "./shift-time";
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
import {
  hrisErrorMessage,
  hrisFieldErrors,
  type HrisErrorContext,
} from "@/lib/hris/error-messages";

const workflowTabs = [
  "Staff profiles",
  "Weekly schedule",
  "Attendance",
  "Leave",
] as const;

function isHrisAdministrator(role: string | undefined): boolean {
  return role === "SUPERADMIN" || role === "ADMIN" || role === "HR";
}

export function HrisView({
  initialTab = "Staff profiles",
}: {
  initialTab?: (typeof workflowTabs)[number] | "Configuration";
}) {
  const { user } = useAuth();
  const { requestNavigation } = useNavigationGuard();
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
  const accessibleWorkflows = workflowTabs.filter((tab) => {
    if (tab === "Staff profiles") return canReadStaff;
    if (tab === "Weekly schedule") return canSchedule;
    if (tab === "Attendance") return canAttendance;
    return canLeave;
  });
  const availableTabs = [...accessibleWorkflows, "Configuration"] as const;
  const activeTab = availableTabs.some((tab) => tab === selectedTab)
    ? selectedTab
    : availableTabs[0];
  const showingConfiguration = activeTab === "Configuration";
  const active = activeTab;
  const [departments, setDepartments] = useState<HrisDepartment[]>([]);
  const [jobTitles, setJobTitles] = useState<HrisCatalogItem[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<HrisCatalogItem[]>([]);
  const [shiftTemplates, setShiftTemplates] = useState<HrisShiftTemplate[]>([]);
  const [users, setUsers] = useState<HrisUserOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [dialogFieldErrors, setDialogFieldErrors] = useState<
    Record<string, string>
  >({});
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
  const [managementDialog, setManagementDialog] = useState<
    "Departments" | "Job titles" | "Leave types" | "Shift templates" | null
  >(null);
  const [managerDepartment, setManagerDepartment] =
    useState<HrisDepartment | null>(null);

  const closeManagementDialog = useCallback(
    () => setManagementDialog(null),
    [],
  );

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
      setError(
        hrisErrorMessage(
          caught,
          "Team settings could not be loaded. Check your connection and try again.",
          "team configuration",
        ),
      );
    } finally {
      setLoading(false);
    }
  }, [canConfigure, canRead]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(
    action: () => Promise<unknown>,
    message: string,
    context: HrisErrorContext,
  ) {
    setError(null);
    setNotice(null);
    setDialogError(null);
    setDialogFieldErrors({});
    try {
      await action();
      setNotice(message);
      await load();
      return true;
    } catch (caught) {
      setDialogFieldErrors(hrisFieldErrors(caught));
      setDialogError(
        hrisErrorMessage(
          caught,
          `${context[0].toUpperCase()}${context.slice(1)} could not be saved. Check the details and try again.`,
          context,
        ),
      );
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
        onChange={(tab) => {
          const nextTab = tab as typeof selectedTab;
          if (nextTab === activeTab) return;
          if (requestNavigation(() => setSelectedTab(nextTab))) return;
          setSelectedTab(nextTab);
        }}
        ariaLabel="Human resources sections"
      />
      <div>
        <div
          className={
            showingConfiguration
              ? "grid items-stretch gap-5 xl:grid-cols-2"
              : "min-w-0"
          }
        >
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
          ) : active === "Weekly schedule" ? (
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
                canReadStaff={canReadStaff}
                canReadHistory={hasPermission(user, permissions.hrisRead)}
                canReadActors={hasPermission(user, permissions.usersRead)}
                currentActor={
                  user
                    ? {
                        id: user.id,
                        name: `${user.firstName} ${user.lastName}`,
                      }
                    : undefined
                }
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
          ) : (
            <>
              <DepartmentPanel
                departments={departments}
                canConfigure={canConfigure}
                onViewAll={() => setManagementDialog("Departments")}
                onAdd={() => {
                  setDialogError(null);
                  setDialogFieldErrors({});
                  setDepartmentDialog("new");
                }}
                onEdit={(item) => {
                  setDialogError(null);
                  setDialogFieldErrors({});
                  setDepartmentDialog(item);
                }}
                onManagers={(item) => {
                  setDialogError(null);
                  setDialogFieldErrors({});
                  setManagerDepartment(item);
                }}
              />
              <CatalogPanel
                title="Job titles"
                items={jobTitles}
                canConfigure={canConfigure}
                onViewAll={() => setManagementDialog("Job titles")}
                onAdd={() => {
                  setDialogError(null);
                  setDialogFieldErrors({});
                  setCatalogDialog({ tab: "Job titles", item: "new" });
                }}
                onEdit={(item) => {
                  setDialogError(null);
                  setDialogFieldErrors({});
                  setCatalogDialog({ tab: "Job titles", item });
                }}
              />
              <CatalogPanel
                title="Leave types"
                items={leaveTypes}
                canConfigure={canConfigure}
                onViewAll={() => setManagementDialog("Leave types")}
                onAdd={() => {
                  setDialogError(null);
                  setDialogFieldErrors({});
                  setCatalogDialog({ tab: "Leave types", item: "new" });
                }}
                onEdit={(item) => {
                  setDialogError(null);
                  setDialogFieldErrors({});
                  setCatalogDialog({ tab: "Leave types", item });
                }}
              />
              <TemplatePanel
                items={shiftTemplates}
                canConfigure={canConfigure}
                onViewAll={() => setManagementDialog("Shift templates")}
                onAdd={() => {
                  setDialogError(null);
                  setDialogFieldErrors({});
                  setTemplateDialog("new");
                }}
                onEdit={(item) => {
                  setDialogError(null);
                  setDialogFieldErrors({});
                  setTemplateDialog(item);
                }}
              />
            </>
          )}
        </div>
      </div>
      {departmentDialog && (
        <DepartmentDialog
          item={departmentDialog}
          error={dialogError}
          fieldErrors={dialogFieldErrors}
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
              "team configuration",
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
          error={dialogError}
          fieldErrors={dialogFieldErrors}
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
              "team configuration",
            );
            if (saved) setCatalogDialog(null);
            return saved;
          }}
        />
      )}
      {templateDialog && (
        <ShiftTemplateDialog
          item={templateDialog}
          error={dialogError}
          fieldErrors={dialogFieldErrors}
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
              "team configuration",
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
          saveError={dialogError}
          onClose={() => setManagerDepartment(null)}
          onSave={(userId, assigned) =>
            save(
              () =>
                updateDepartmentManager(managerDepartment.id, userId, assigned),
              assigned
                ? "Department manager assigned."
                : "Department manager removed.",
              "department managers",
            )
          }
        />
      )}
      {managementDialog === "Departments" && (
        <ConfigurationManagementDialog
          title="Departments"
          items={departments}
          canConfigure={canConfigure}
          onClose={closeManagementDialog}
          onEdit={(item) => {
            setManagementDialog(null);
            setDialogError(null);
            setDialogFieldErrors({});
            setDepartmentDialog(item);
          }}
          onManagers={(item) => {
            setManagementDialog(null);
            setDialogError(null);
            setDialogFieldErrors({});
            setManagerDepartment(item);
          }}
          getDetails={(item) =>
            `Housekeeping ${item.housekeepingEnabled ? "enabled" : "disabled"}`
          }
        />
      )}
      {managementDialog === "Job titles" && (
        <ConfigurationManagementDialog
          title="Job titles"
          items={jobTitles}
          canConfigure={canConfigure}
          onClose={closeManagementDialog}
          onEdit={(item) => {
            setManagementDialog(null);
            setDialogError(null);
            setDialogFieldErrors({});
            setCatalogDialog({ tab: "Job titles", item });
          }}
        />
      )}
      {managementDialog === "Leave types" && (
        <ConfigurationManagementDialog
          title="Leave types"
          items={leaveTypes}
          canConfigure={canConfigure}
          onClose={closeManagementDialog}
          onEdit={(item) => {
            setManagementDialog(null);
            setDialogError(null);
            setDialogFieldErrors({});
            setCatalogDialog({ tab: "Leave types", item });
          }}
        />
      )}
      {managementDialog === "Shift templates" && (
        <ConfigurationManagementDialog
          title="Shift templates"
          items={shiftTemplates}
          canConfigure={canConfigure}
          onClose={closeManagementDialog}
          onEdit={(item) => {
            setManagementDialog(null);
            setDialogError(null);
            setDialogFieldErrors({});
            setTemplateDialog(item);
          }}
          getDetails={(item) => (
            <span className="tabular-nums">
              {formatShiftTime(item.startTime)}–{formatShiftTime(item.endTime)}
              {item.overnight ? " · Ends next day" : ""}
            </span>
          )}
        />
      )}
    </div>
  );
}

function ConfigurationRow({
  name,
  active,
  details,
  actions,
}: {
  name: string;
  active: boolean;
  details?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-48">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="break-words text-sm font-medium">{name}</span>
          <StatusBadge tone={active ? "success" : "neutral"}>
            {active ? "Active" : "Inactive"}
          </StatusBadge>
        </div>
        {details && (
          <div className="mt-1 text-xs text-muted-foreground">{details}</div>
        )}
      </div>
      {actions && (
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {actions}
        </div>
      )}
    </li>
  );
}

type ConfigurationItem = {
  id: string;
  name: string;
  active: boolean;
};

type ConfigurationStatusFilter = "all" | "active" | "inactive";

function ConfigurationCard<T extends ConfigurationItem>({
  title,
  items,
  canConfigure,
  addLabel,
  emptyTitle,
  emptyDescription,
  onViewAll,
  onAdd,
  onEdit,
  onManagers,
  getDetails,
}: {
  title: string;
  items: T[];
  canConfigure: boolean;
  addLabel: string;
  emptyTitle: string;
  emptyDescription: string;
  onViewAll: () => void;
  onAdd: () => void;
  onEdit: (item: T) => void;
  onManagers?: (item: T) => void;
  getDetails?: (item: T) => ReactNode;
}) {
  const activeItems = items.filter((item) => item.active);
  const visibleItems = activeItems.slice(0, 3);

  return (
    <Card
      className="flex h-full flex-col"
      bodyClassName="flex flex-1 flex-col"
      title={title}
      action={
        canConfigure ? (
          <Button size="sm" onClick={onAdd}>
            {addLabel}
          </Button>
        ) : undefined
      }
    >
      {visibleItems.length ? (
        <ul aria-label={title} className="divide-y divide-border-soft">
          {visibleItems.map((item) => (
            <ConfigurationRow
              key={item.id}
              name={item.name}
              active={item.active}
              details={getDetails?.(item)}
              actions={
                canConfigure ? (
                  <>
                    {onManagers && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onManagers(item)}
                      >
                        Managers
                      </Button>
                    )}
                    <ActionButton
                      action="edit"
                      iconOnly={false}
                      size="sm"
                      onClick={() => onEdit(item)}
                    >
                      Edit
                    </ActionButton>
                  </>
                ) : undefined
              }
            />
          ))}
        </ul>
      ) : (
        <EmptyState
          title={items.length ? `No active ${title.toLowerCase()}` : emptyTitle}
          description={
            items.length
              ? "Inactive items are available in the management view."
              : emptyDescription
          }
        />
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border-soft pt-3">
        <p className="text-xs text-muted-foreground">
          {activeItems.length > 3
            ? `Showing 3 of ${activeItems.length} active items.`
            : activeItems.length
              ? `${activeItems.length} active ${
                  activeItems.length === 1 ? "item" : "items"
                } shown.`
              : items.length
                ? "No active items shown."
                : "No items configured yet."}
        </p>
        <Button size="sm" variant="ghost" onClick={onViewAll}>
          View all ({items.length})
        </Button>
      </div>
    </Card>
  );
}

function DepartmentPanel({
  departments,
  canConfigure,
  onViewAll,
  onAdd,
  onEdit,
  onManagers,
}: {
  departments: HrisDepartment[];
  canConfigure: boolean;
  onViewAll: () => void;
  onAdd: () => void;
  onEdit: (item: HrisDepartment) => void;
  onManagers: (item: HrisDepartment) => void;
}) {
  return (
    <ConfigurationCard
      title="Departments"
      items={departments}
      canConfigure={canConfigure}
      addLabel="Add department"
      emptyTitle="No departments configured"
      emptyDescription="Create a department before creating staff profiles."
      onViewAll={onViewAll}
      onAdd={onAdd}
      onEdit={onEdit}
      onManagers={onManagers}
      getDetails={(department) =>
        `Housekeeping ${department.housekeepingEnabled ? "enabled" : "disabled"}`
      }
    />
  );
}

function CatalogPanel({
  title,
  items,
  canConfigure,
  onViewAll,
  onAdd,
  onEdit,
}: {
  title: string;
  items: HrisCatalogItem[];
  canConfigure: boolean;
  onViewAll: () => void;
  onAdd: () => void;
  onEdit: (item: HrisCatalogItem) => void;
}) {
  return (
    <ConfigurationCard
      title={title}
      items={items}
      canConfigure={canConfigure}
      addLabel={`Add ${title.slice(0, -1).toLowerCase()}`}
      emptyTitle={`No ${title.toLowerCase()} configured`}
      emptyDescription="Add an entry to make it available for your team."
      onViewAll={onViewAll}
      onAdd={onAdd}
      onEdit={onEdit}
    />
  );
}

function TemplatePanel({
  items,
  canConfigure,
  onViewAll,
  onAdd,
  onEdit,
}: {
  items: HrisShiftTemplate[];
  canConfigure: boolean;
  onViewAll: () => void;
  onAdd: () => void;
  onEdit: (item: HrisShiftTemplate) => void;
}) {
  return (
    <ConfigurationCard
      title="Shift templates"
      items={items}
      canConfigure={canConfigure}
      addLabel="Add shift template"
      emptyTitle="No shift templates configured"
      emptyDescription="Create a template before roster planning begins."
      onViewAll={onViewAll}
      onAdd={onAdd}
      onEdit={onEdit}
      getDetails={(item) => (
        <span className="tabular-nums">
          {formatShiftTime(item.startTime)}–{formatShiftTime(item.endTime)}
          {item.overnight ? " · Ends next day" : ""}
        </span>
      )}
    />
  );
}

function ConfigurationManagementDialog<T extends ConfigurationItem>({
  title,
  items,
  canConfigure,
  onClose,
  onEdit,
  onManagers,
  getDetails,
}: {
  title: string;
  items: T[];
  canConfigure: boolean;
  onClose: () => void;
  onEdit: (item: T) => void;
  onManagers?: (item: T) => void;
  getDetails?: (item: T) => ReactNode;
}) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ConfigurationStatusFilter>("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);

  const filteredItems = useMemo(() => {
    const normalizedSearch = search.toLowerCase();
    return items.filter((item) => {
      const matchesSearch = item.name.toLowerCase().includes(normalizedSearch);
      const matchesStatus =
        status === "all" ||
        (status === "active" && item.active) ||
        (status === "inactive" && !item.active);
      return matchesSearch && matchesStatus;
    });
  }, [items, search, status]);
  const totalPages = Math.max(Math.ceil(filteredItems.length / pageSize), 1);
  const currentPage = Math.min(page, totalPages);
  const pageItems = filteredItems.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setStatus("all");
    setPage(1);
  }

  return (
    <Dialog
      title={`Manage ${title.toLowerCase()}`}
      description={`${items.length} total ${items.length === 1 ? "item" : "items"} · Search, filter, and update status as needed.`}
      size="lg"
      onClose={onClose}
      footer={
        <div className="flex justify-end">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <form
        className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
        onSubmit={submitSearch}
      >
        <Input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder={`Search ${title.toLowerCase()}`}
          aria-label={`Search ${title}`}
          maxLength={200}
        />
        <Select
          value={status}
          aria-label={`Filter ${title} by status`}
          onChange={(event) => {
            setStatus(event.target.value as ConfigurationStatusFilter);
            setPage(1);
          }}
          className="sm:min-w-36"
        >
          <option value="all">All</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
        <Button type="submit">Search</Button>
      </form>
      {(search || status !== "all") && (
        <div className="mt-3 flex justify-end">
          <Button variant="ghost" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        </div>
      )}

      {pageItems.length ? (
        <ul
          aria-label={`${title} management list`}
          className="mt-4 divide-y divide-border-soft"
        >
          {pageItems.map((item) => (
            <ConfigurationRow
              key={item.id}
              name={item.name}
              active={item.active}
              details={getDetails?.(item)}
              actions={
                canConfigure ? (
                  <>
                    {onManagers && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => onManagers(item)}
                      >
                        Managers
                      </Button>
                    )}
                    <ActionButton
                      action="edit"
                      iconOnly={false}
                      size="sm"
                      onClick={() => onEdit(item)}
                    >
                      Edit
                    </ActionButton>
                  </>
                ) : undefined
              }
            />
          ))}
        </ul>
      ) : (
        <div className="mt-4">
          <EmptyState
            title={`No ${status === "all" ? "matching" : status} ${title.toLowerCase()}`}
            description={
              search
                ? "Try a different search term or clear the filters."
                : "There are no items in this view yet."
            }
          />
        </div>
      )}
      <TablePagination
        page={currentPage}
        totalPages={totalPages}
        total={filteredItems.length}
        count={pageItems.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(size) => {
          setPage(1);
          setPageSize(size);
        }}
      />
    </Dialog>
  );
}

function DepartmentDialog({
  item,
  error,
  fieldErrors,
  onClose,
  onSave,
}: {
  item: HrisDepartment | "new";
  error?: string | null;
  fieldErrors?: Record<string, string>;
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
        error={error}
        onClose={onClose}
        onSubmit={() =>
          onSave({ name: name.trim(), active, housekeepingEnabled })
        }
      >
        <Field label="Name" required error={fieldErrors?.name}>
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
  error,
  fieldErrors,
  onClose,
  onSave,
}: {
  title: string;
  item: HrisCatalogItem | "new";
  error?: string | null;
  fieldErrors?: Record<string, string>;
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
        error={error}
        onClose={onClose}
        onSubmit={() => onSave({ name: name.trim(), active })}
      >
        <Field label="Name" required error={fieldErrors?.name}>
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
  error,
  fieldErrors,
  onClose,
  onSave,
}: {
  item: HrisShiftTemplate | "new";
  error?: string | null;
  fieldErrors?: Record<string, string>;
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
  const hasTimes = Boolean(startTime && endTime);
  const overnight = hasTimes && endTime <= startTime;
  const [active, setActive] = useState(item === "new" ? true : item.active);
  return (
    <Dialog
      title={item === "new" ? "Add shift template" : "Edit shift template"}
      onClose={onClose}
    >
      <SimpleForm
        submitLabel={item === "new" ? "Create template" : "Save template"}
        error={error}
        onClose={onClose}
        onSubmit={() =>
          onSave({ name: name.trim(), startTime, endTime, overnight, active })
        }
      >
        <Field label="Name" required error={fieldErrors?.name}>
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
          <Field label="Start time" required error={fieldErrors?.startTime}>
            <Input
              type="time"
              value={startTime}
              required
              onChange={(event) => setStartTime(event.target.value)}
            />
          </Field>
          <Field label="End time" required error={fieldErrors?.endTime}>
            <Input
              type="time"
              value={endTime}
              required
              onChange={(event) => setEndTime(event.target.value)}
            />
          </Field>
        </div>
        <p role="status" className="text-xs text-muted-foreground">
          {hasTimes
            ? overnight
              ? `Ends next day${startTime === endTime ? " · 24-hour shift" : ""} (Manila time).`
              : "Ends the same day (Manila time)."
            : "Enter start and end times to see the shift timing."}
        </p>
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
  saveError,
  onClose,
  onSave,
}: {
  department: HrisDepartment;
  users: HrisUserOption[];
  saveError?: string | null;
  onClose: () => void;
  onSave: (userId: string, assigned: boolean) => Promise<boolean>;
}) {
  const [managerIds, setManagerIds] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setManagerIds(null);
    setError(null);
    void listDepartmentManagers(department.id).then(
      (items) => setManagerIds(items.map((item) => item.userId)),
      (failure: unknown) =>
        setError(
          hrisErrorMessage(
            failure,
            "Department managers could not be loaded. Refresh and try again.",
            "department managers",
          ),
        ),
    );
  }, [department.id, retry]);
  const managers = users.filter(
    (user) => user.role === "MANAGER" && user.status === "ACTIVE",
  );
  return (
    <Dialog
      title={`${department.name} managers`}
      description="Assign active manager accounts to scope their operational HRIS access."
      onClose={onClose}
    >
      {error || saveError ? (
        <div role="alert" className="space-y-2 text-sm text-destructive">
          <p>{error ?? saveError}</p>
          {error && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setRetry((value) => value + 1)}
            >
              Retry managers
            </Button>
          )}
        </div>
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
  error,
  onClose,
  onSubmit,
  children,
}: {
  submitLabel: string;
  error?: string | null;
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
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-destructive-border bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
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
