"use client";
import { ChevronDown } from "lucide-react";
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
  TablePagination,
  DEFAULT_PAGE_SIZE,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  StatusBadge,
} from "@/components/ui";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useSearchParams } from "next/navigation";

import { useAuth } from "@/components/auth/auth-provider";
import { ApiRequestError } from "@/lib/api";
import { getIdempotencyAttempt, type IdempotencyAttempt } from "@/lib/api";
import { listAccommodationUnits } from "@/lib/accommodations/accommodations-api";
import type { AccommodationUnit } from "@/lib/accommodations/types";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  assignHousekeepingTask,
  amendHousekeepingTaskRequirements,
  cancelHousekeepingTask,
  claimHousekeepingTask,
  completeHousekeepingTask,
  createHousekeepingTask,
  getHousekeepingTask,
  getHousekeepingRoomInventory,
  listHousekeepingMaterials,
  listHousekeepingAssignees,
  listHousekeepingTaskTypes,
  listHousekeepingTasks,
  previewHousekeepingTaskCompletion,
  previewStartHousekeepingTask,
  replaceHousekeepingTaskMaterials,
  startHousekeepingTask,
  type CancelHousekeepingTaskInput,
  type CompleteHousekeepingTaskInput,
  type HousekeepingMaterial,
  type HousekeepingPreviewHolding,
  type HousekeepingTaskMaterialSummary,
  type HousekeepingRoomInspectionInput,
  type HousekeepingTaskType,
  type HousekeepingTaskDispositionInput,
  type HousekeepingTaskStartPreview,
  type StartHousekeepingTaskInput,
} from "@/lib/housekeeping";
import { listReservations } from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";
import type {
  HousekeepingAssignee,
  HousekeepingTask,
  HousekeepingRoomInventory,
  HousekeepingTaskListQuery,
  HousekeepingTaskPriority,
  HousekeepingTaskSource,
  HousekeepingTaskStatus,
} from "@/lib/housekeeping";
import { HousekeepingSectionNav } from "./housekeeping-section-nav";

const statusLabels: Record<HousekeepingTaskStatus, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In progress",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const statusTones: Record<
  HousekeepingTaskStatus,
  "warning" | "info" | "success" | "neutral"
> = {
  PENDING: "warning",
  IN_PROGRESS: "info",
  COMPLETED: "success",
  CANCELLED: "neutral",
};

const priorityLabels: Record<HousekeepingTaskPriority, string> = {
  LOW: "Low",
  NORMAL: "Normal",
  HIGH: "High",
  URGENT: "Urgent",
};

type TaskAction =
  | { type: "create" }
  | {
      type: "claim" | "assign" | "start" | "complete" | "cancel" | "materials";
      task: HousekeepingTask;
    };

async function loadAllHousekeepingMaterials(): Promise<HousekeepingMaterial[]> {
  const first = await listHousekeepingMaterials({ page: 1, limit: 100 });
  const remaining = await Promise.all(
    Array.from(
      { length: Math.max(0, first.pagination.totalPages - 1) },
      (_, index) => listHousekeepingMaterials({ page: index + 2, limit: 100 }),
    ),
  );
  return [first, ...remaining].flatMap((page) => page.data);
}

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Housekeeping tasks could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to view housekeeping tasks.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "Housekeeping is temporarily unavailable. Please try again later.";
  return error.message;
}

function mutationError(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "The task could not be updated. Please try again.";
  if (error.status === 403)
    return "You do not have permission to perform this task action.";
  if (error.status === 404) return "This task no longer exists.";
  if (error.status === 409)
    return "This task changed before the action completed. The latest task state has been loaded.";
  if (error.status === 429)
    return "Too many requests. Please wait before trying again.";
  if (error.status === 503)
    return "Housekeeping is temporarily unavailable. Please try again later.";
  return error.message;
}

function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function materialUnitLabel(unit: {
  code: string;
  symbol: string | null;
}): string {
  return unit.symbol ? `${unit.code} (${unit.symbol})` : unit.code;
}

function staffName(
  staff: HousekeepingTask["assignedTo"] | HousekeepingTask["createdBy"],
): string {
  return staff ? `${staff.firstName} ${staff.lastName}` : "Unassigned";
}

function uniqueById<T extends { id: string }>(items: T[]): T[] {
  return [...new Map(items.map((item) => [item.id, item])).values()];
}

type TaskMaterialShortage = {
  materialId: string;
  sku: string;
  name: string;
  required: string;
  available: string;
  shortage: string;
  unit: { code: string; symbol: string | null };
};

function parseTaskMaterialShortages(
  error: unknown,
): TaskMaterialShortage[] | null {
  if (!(error instanceof ApiRequestError)) return null;
  if (error.body?.code !== "HOUSEKEEPING_TASK_MATERIAL_SHORTAGE") return null;
  if (!Array.isArray(error.body.shortages)) return [];
  const shortages = error.body.shortages.filter(
    (item): item is TaskMaterialShortage => {
      if (typeof item !== "object" || item === null) return false;
      const candidate = item as Record<string, unknown>;
      const unit = candidate.unit;
      return (
        typeof candidate.materialId === "string" &&
        typeof candidate.sku === "string" &&
        typeof candidate.name === "string" &&
        typeof candidate.required === "string" &&
        typeof candidate.available === "string" &&
        typeof candidate.shortage === "string" &&
        typeof unit === "object" &&
        unit !== null &&
        typeof (unit as Record<string, unknown>).code === "string" &&
        ((unit as Record<string, unknown>).symbol === null ||
          typeof (unit as Record<string, unknown>).symbol === "string")
      );
    },
  );
  return shortages;
}

function isNonNegativeQuantity(value: string): boolean {
  return /^\d{1,11}(?:\.\d{1,3})?$/.test(value.trim());
}

function quantitiesMatch(values: string[], target: string): boolean {
  return (
    Math.abs(
      values.reduce((sum, value) => sum + Number(value), 0) - Number(target),
    ) < 0.0005
  );
}

export function HousekeepingView() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const notificationTaskId = searchParams?.get("taskId") ?? null;
  const [items, setItems] = useState<HousekeepingTask[]>([]);
  const [query, setQuery] = useState<HousekeepingTaskListQuery>({
    page: 1,
    limit: DEFAULT_PAGE_SIZE,
  });
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const moreFiltersId = useId();
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<HousekeepingTask | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [action, setAction] = useState<TaskAction | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lookupUnits, setLookupUnits] = useState<AccommodationUnit[]>([]);
  const [lookupStaff, setLookupStaff] = useState<HousekeepingAssignee[]>([]);
  const [lookupReservations, setLookupReservations] = useState<
    StaffReservation[]
  >([]);
  const [lookupTaskTypes, setLookupTaskTypes] = useState<
    HousekeepingTaskType[]
  >([]);
  const [lookupMaterials, setLookupMaterials] = useState<
    HousekeepingMaterial[]
  >([]);
  const [lookupNotice, setLookupNotice] = useState<string | null>(null);
  const canCreate = hasPermission(user, permissions.housekeepingCreate);
  const canUpdate = hasPermission(user, permissions.housekeepingUpdate);
  const canAssign = hasPermission(user, permissions.housekeepingAssign);
  const canCancel = hasPermission(user, permissions.housekeepingCancel);
  const canReadAccommodations = hasPermission(
    user,
    permissions.accommodationsRead,
  );
  const canReadReservations = hasPermission(user, permissions.reservationsRead);
  const canReadInventory = hasPermission(
    user,
    permissions.housekeepingInventoryRead,
  );
  const isAdministrator = user?.role === "ADMIN" || user?.role === "SUPERADMIN";

  const taskLoadSequence = useRef(0);
  const loadTasks = useCallback(async () => {
    const sequence = ++taskLoadSequence.current;
    setIsLoading(true);
    setError(null);
    try {
      const result = await listHousekeepingTasks(query);
      if (sequence !== taskLoadSequence.current) return;
      setItems(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught) {
      if (sequence === taskLoadSequence.current) setError(errorMessage(caught));
    } finally {
      if (sequence === taskLoadSequence.current) setIsLoading(false);
    }
  }, [query]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);
  useEffect(() => {
    if (!notificationTaskId) return;
    let active = true;
    setIsLoadingDetail(true);
    void getHousekeepingTask(notificationTaskId)
      .then((task) => {
        if (active) setSelected(task);
      })
      .catch((caught) => {
        if (active) setError(errorMessage(caught));
      })
      .finally(() => {
        if (active) setIsLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [notificationTaskId]);

  useEffect(() => {
    let active = true;
    async function loadLookups() {
      const lookups = await Promise.allSettled([
        canReadAccommodations
          ? listAccommodationUnits({ page: 1, limit: 100 })
          : Promise.resolve(null),
        canAssign
          ? listHousekeepingAssignees({ page: 1, limit: 100 })
          : Promise.resolve(null),
        canReadReservations
          ? listReservations({ page: 1, limit: 100 })
          : Promise.resolve(null),
        listHousekeepingTaskTypes({ isActive: true, page: 1, limit: 100 }),
        canReadInventory
          ? loadAllHousekeepingMaterials()
          : Promise.resolve([] as HousekeepingMaterial[]),
      ]);
      if (!active) return;
      const [units, staff, reservations, taskTypes, materials] = lookups;
      if (units.status === "fulfilled" && units.value)
        setLookupUnits(units.value.data);
      if (staff.status === "fulfilled" && staff.value)
        setLookupStaff(staff.value.data);
      if (reservations.status === "fulfilled" && reservations.value)
        setLookupReservations(reservations.value.data);
      if (taskTypes.status === "fulfilled" && taskTypes.value)
        setLookupTaskTypes(taskTypes.value.data);
      if (materials.status === "fulfilled") setLookupMaterials(materials.value);
      if (lookups.some((result) => result.status === "rejected"))
        setLookupNotice(
          "Some filter options could not be loaded. Your current task results remain available.",
        );
    }
    void loadLookups();
    return () => {
      active = false;
    };
  }, [canAssign, canReadAccommodations, canReadInventory, canReadReservations]);

  const unitOptions = uniqueById(
    lookupUnits.length
      ? lookupUnits
      : items.map((task) => task.accommodationUnit),
  );
  const staffOptions = uniqueById(lookupStaff);
  const reservationOptions = uniqueById(
    lookupReservations.length
      ? lookupReservations.map((reservation) => ({
          id: reservation.id,
          bookingReference: reservation.bookingReference,
        }))
      : items.flatMap((task) =>
          task.reservation
            ? [
                {
                  id: task.reservation.id,
                  bookingReference: task.reservation.bookingReference,
                },
              ]
            : [],
        ),
  );
  const taskTypeOptions = uniqueById(
    lookupTaskTypes.length
      ? lookupTaskTypes
      : items.flatMap((task) => (task.taskType ? [task.taskType] : [])),
  ).map(({ id, code, name }) => ({ id, code, name }));

  function updateFilter<Key extends keyof HousekeepingTaskListQuery>(
    key: Key,
    value: HousekeepingTaskListQuery[Key],
  ) {
    setQuery((current) => ({
      ...current,
      [key]: typeof value === "string" ? value.trim() || undefined : value,
      page: 1,
    }));
  }

  function assignmentFilterValue(value: HousekeepingTaskListQuery): string {
    if (value.assignedToStaffId) return `staff:${value.assignedToStaffId}`;
    if (value.mine) return "mine";
    if (value.unassigned) return "unassigned";
    if (value.needsReassignment) return "needs-reassignment";
    return "";
  }

  function updateAssignmentFilter(value: string) {
    setQuery((current) => {
      const next: HousekeepingTaskListQuery = {
        ...current,
        page: 1,
        assignedToStaffId: undefined,
        mine: undefined,
        unassigned: undefined,
        needsReassignment: undefined,
      };
      if (value.startsWith("staff:")) next.assignedToStaffId = value.slice(6);
      if (value === "mine") next.mine = true;
      if (value === "unassigned") next.unassigned = true;
      if (value === "needs-reassignment") next.needsReassignment = true;
      return next;
    });
  }

  async function openTask(task: HousekeepingTask) {
    setIsLoadingDetail(true);
    setError(null);
    try {
      setSelected(await getHousekeepingTask(task.id));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsLoadingDetail(false);
    }
  }

  async function applyTaskUpdate(
    operation: () => Promise<HousekeepingTask>,
    message: string,
  ) {
    try {
      const updated = await operation();
      setSelected(updated);
      setAction(null);
      setNotice(message);
      await loadTasks();
      return true;
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409) {
        await loadTasks();
        if (selected) {
          try {
            setSelected(await getHousekeepingTask(selected.id));
          } catch {
            setSelected(null);
          }
        }
      }
      throw caught instanceof Error ? caught : new Error(mutationError(caught));
    }
  }

  const advancedFilterCount = [
    query.priority,
    query.source,
    query.taskTypeId,
    query.reservationId,
  ].filter(Boolean).length;
  const page = query.page ?? 1;
  const pageSize = query.limit ?? DEFAULT_PAGE_SIZE;
  return (
    <div>
      <PageHeader
        title="Rooms & tasks"
        description="Assign cleaning tasks and track room readiness."
      />
      <HousekeepingSectionNav
        active="tasks"
        actions={
          canCreate && (
            <Button onClick={() => setAction({ type: "create" })}>
              Create cleaning task
            </Button>
          )
        }
      />
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      <Card>
        <div className="space-y-4 [&_label]:font-normal">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Status">
              <select
                value={query.status ?? ""}
                onChange={(event) =>
                  updateFilter(
                    "status",
                    (event.target.value || undefined) as
                      HousekeepingTaskStatus | undefined,
                  )
                }
                className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              >
                <option value="">All statuses</option>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Unit">
              <select
                value={query.accommodationUnitId ?? ""}
                onChange={(event) =>
                  updateFilter("accommodationUnitId", event.target.value)
                }
                className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              >
                <option value="">All units</option>
                {unitOptions.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.name} ({unit.code})
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Assignment">
              <select
                value={assignmentFilterValue(query)}
                onChange={(event) => updateAssignmentFilter(event.target.value)}
                className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              >
                <option value="">All tasks</option>
                <option value="mine">Assigned to me</option>
                <option value="unassigned">Unassigned</option>
                <option value="needs-reassignment">Needs reassignment</option>
                {staffOptions.map((staff) => (
                  <option key={staff.id} value={`staff:${staff.id}`}>
                    {staff.firstName} {staff.lastName} ({staff.employeeNumber} ·{" "}
                    {staff.department.name})
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div id={moreFiltersId} hidden={!moreFiltersOpen}>
            <div className="grid gap-3 border-t border-border-soft pt-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Priority">
                <select
                  value={query.priority ?? ""}
                  onChange={(event) =>
                    updateFilter(
                      "priority",
                      (event.target.value || undefined) as
                        HousekeepingTaskPriority | undefined,
                    )
                  }
                  className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                >
                  <option value="">All priorities</option>
                  {Object.entries(priorityLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Source">
                <select
                  value={query.source ?? ""}
                  onChange={(event) =>
                    updateFilter(
                      "source",
                      (event.target.value || undefined) as
                        HousekeepingTaskSource | undefined,
                    )
                  }
                  className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                >
                  <option value="">All sources</option>
                  <option value="CHECKOUT">Checkout</option>
                  <option value="MANUAL">Manual</option>
                </select>
              </Field>
              <Field label="Task type">
                <select
                  value={query.taskTypeId ?? ""}
                  onChange={(event) =>
                    updateFilter("taskTypeId", event.target.value || undefined)
                  }
                  className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                >
                  <option value="">All task types</option>
                  {taskTypeOptions.map((taskType) => (
                    <option key={taskType.id} value={taskType.id}>
                      {taskType.name} ({taskType.code})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Reservation">
                <select
                  value={query.reservationId ?? ""}
                  onChange={(event) =>
                    updateFilter("reservationId", event.target.value)
                  }
                  className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                >
                  <option value="">All reservations</option>
                  {reservationOptions.map((reservation) => (
                    <option key={reservation.id} value={reservation.id}>
                      {reservation.bookingReference}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="font-normal"
              aria-expanded={moreFiltersOpen}
              aria-controls={moreFiltersId}
              onClick={() => setMoreFiltersOpen((open) => !open)}
            >
              More filters
              {advancedFilterCount > 0 ? ` (${advancedFilterCount})` : ""}
              <ChevronDown
                aria-hidden="true"
                size={14}
                className={`transition-transform duration-150 motion-reduce:transition-none ${moreFiltersOpen ? "rotate-180" : ""}`}
              />
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  const reset = { page: 1, limit: pageSize };
                  setQuery(reset);
                }}
              >
                Clear filters
              </Button>
            </div>
          </div>
        </div>
        {lookupNotice && (
          <p className="mt-3 text-xs text-muted-foreground">{lookupNotice}</p>
        )}
      </Card>
      <Card className="mt-4">
        {error ? (
          <>
            <EmptyState title="Tasks could not be loaded" description={error} />
            <div className="pb-8 text-center">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void loadTasks()}
              >
                Retry
              </Button>
            </div>
          </>
        ) : isLoading ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading housekeeping tasks…
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No housekeeping tasks found"
            description="No tasks match the current filters. Checkout-created and manual tasks will appear here."
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Housekeeping tasks"
                columns={[
                  { width: 230 },
                  { width: 110 },
                  { width: 180 },
                  { width: 90 },
                  { width: 130 },
                  { width: 220 },
                  { width: 190 },
                  { width: 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Unit</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Task type</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Assigned to</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead sticky>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((task) => (
                    <TableRow key={task.id}>
                      <TableCell>
                        <p className="font-semibold">
                          <TruncatedText>
                            {task.accommodationUnit.name}
                          </TruncatedText>
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          <TruncatedText>
                            {task.accommodationUnit.code}
                          </TruncatedText>
                        </p>
                      </TableCell>
                      <TableCell className="text-foreground-muted">
                        {task.source === "CHECKOUT" ? "Checkout" : "Manual"}
                      </TableCell>
                      <TableCell>
                        {task.taskType
                          ? `${task.taskType.name} (${task.taskType.code})`
                          : "General"}
                      </TableCell>
                      <TableCell>
                        {task.status === "COMPLETED" ||
                        task.status === "CANCELLED"
                          ? "N/A"
                          : priorityLabels[task.priority]}
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={statusTones[task.status]}>
                          {statusLabels[task.status]}
                        </StatusBadge>
                      </TableCell>
                      <TableCell>
                        {staffName(task.assignedTo)}
                        {task.needsReassignment && (
                          <p className="mt-1 text-xs text-warning-foreground">
                            <TruncatedText>Needs reassignment</TruncatedText>
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="text-foreground-muted">
                        {dateTime(task.createdAt)}
                      </TableCell>
                      <TableCell sticky>
                        <ActionPill>
                          <ActionButton
                            action="details"
                            size="sm"
                            disabled={isLoadingDetail}
                            loading={isLoadingDetail}
                            onClick={() => void openTask(task)}
                          >
                            Details
                          </ActionButton>
                        </ActionPill>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
        {!isLoading && !error && (
          <TablePagination
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              setQuery((current) => ({ ...current, page: 1, limit: size }));
            }}
            page={page}
            totalPages={totalPages}
            total={total}
            count={items.length}
            disabled={isLoading}
            onPageChange={(page) =>
              setQuery((current) => ({ ...current, page }))
            }
          />
        )}
      </Card>
      {selected && (
        <HousekeepingTaskDetailsDialog
          task={selected}
          onClose={() => setSelected(null)}
          canUpdate={canUpdate}
          canAssign={canAssign}
          canCancel={canCancel}
          canReadRoomInventory={hasPermission(
            user,
            permissions.housekeepingRead,
          )}
          onAction={(nextAction) => {
            setSelected(null);
            setAction({ type: nextAction, task: selected });
          }}
        />
      )}
      {action &&
        (action.type === "complete" ? (
          <HousekeepingTaskCompletionDialog
            task={action.task}
            onClose={() => setAction(null)}
            onRun={applyTaskUpdate}
          />
        ) : action.type === "start" ? (
          <HousekeepingTaskStartDialog
            task={action.task}
            onClose={() => setAction(null)}
            onRun={applyTaskUpdate}
            onEditMaterials={() =>
              setAction({ type: "materials", task: action.task })
            }
          />
        ) : action.type === "cancel" ? (
          <HousekeepingTaskCancelDialog
            task={action.task}
            onClose={() => setAction(null)}
            onRun={applyTaskUpdate}
            isAdministrator={isAdministrator}
          />
        ) : action.type === "materials" ? (
          <HousekeepingTaskMaterialsDialog
            task={action.task}
            materials={uniqueById([
              ...lookupMaterials,
              ...action.task.materials.map(({ material }) => ({
                id: material.id,
                name: material.name,
                status: material.isActive
                  ? ("ACTIVE" as const)
                  : ("INACTIVE" as const),
                unit: material.unit,
              })),
            ])}
            onClose={() => setAction(null)}
            onRun={applyTaskUpdate}
            isAdministrator={isAdministrator}
          />
        ) : (
          <HousekeepingTaskActionDialog
            action={action}
            units={unitOptions}
            staff={staffOptions}
            taskTypes={lookupTaskTypes}
            materials={lookupMaterials}
            onClose={() => setAction(null)}
            onRun={applyTaskUpdate}
          />
        ))}
    </div>
  );
}

function HousekeepingTaskDetailsDialog({
  task,
  onClose,
  canUpdate,
  canAssign,
  canCancel,
  canReadRoomInventory,
  onAction,
}: {
  task: HousekeepingTask;
  onClose: () => void;
  canUpdate: boolean;
  canAssign: boolean;
  canCancel: boolean;
  canReadRoomInventory: boolean;
  onAction: (action: Exclude<TaskAction["type"], "create">) => void;
}) {
  const open = task.status === "PENDING" || task.status === "IN_PROGRESS";
  const [roomInventory, setRoomInventory] =
    useState<HousekeepingRoomInventory | null>(null);
  const [roomInventoryLoading, setRoomInventoryLoading] =
    useState(canReadRoomInventory);
  const [roomInventoryError, setRoomInventoryError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!canReadRoomInventory) return;
    let active = true;
    setRoomInventoryLoading(true);
    setRoomInventoryError(null);
    void getHousekeepingRoomInventory(task.accommodationUnit.id)
      .then((result) => {
        if (active) setRoomInventory(result);
      })
      .catch((caught) => {
        if (active)
          setRoomInventoryError(
            caught instanceof ApiRequestError
              ? caught.message
              : "Room inventory could not be loaded.",
          );
      })
      .finally(() => {
        if (active) setRoomInventoryLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canReadRoomInventory, task.accommodationUnit.id]);

  return (
    <Dialog
      title="Housekeeping task details"
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          {task.status === "PENDING" && !task.assignedTo && canUpdate && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => onAction("claim")}
            >
              Claim task
            </Button>
          )}
          {open && canAssign && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => onAction("assign")}
            >
              {task.assignedTo ? "Change assignee" : "Assign staff"}
            </Button>
          )}
          {task.status === "PENDING" &&
            task.assignedTo &&
            canUpdate &&
            !task.needsReassignment && (
              <Button type="button" onClick={() => onAction("start")}>
                Start task
              </Button>
            )}
          {task.status === "PENDING" && canUpdate && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => onAction("materials")}
            >
              Edit materials
            </Button>
          )}
          {task.status === "IN_PROGRESS" &&
            canUpdate &&
            !task.needsReassignment && (
              <Button type="button" onClick={() => onAction("complete")}>
                Complete task
              </Button>
            )}
          {open && canCancel && (
            <Button
              type="button"
              variant="danger"
              onClick={() => onAction("cancel")}
            >
              Cancel task
            </Button>
          )}
          <Button type="button" variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      }
    >
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <Detail
          label="Unit"
          value={`${task.accommodationUnit.name} (${task.accommodationUnit.code})`}
        />
        <Detail
          label="Source"
          value={task.source === "CHECKOUT" ? "Checkout" : "Manual"}
        />
        <Detail
          label="Task type"
          value={
            task.taskType
              ? `${task.taskType.name} (${task.taskType.code})`
              : "General"
          }
        />
        <Detail
          label="Priority"
          value={
            task.status === "COMPLETED" || task.status === "CANCELLED"
              ? "N/A"
              : priorityLabels[task.priority]
          }
        />
        <Detail
          label="Status"
          value={
            <StatusBadge tone={statusTones[task.status]}>
              {statusLabels[task.status]}
            </StatusBadge>
          }
        />
        <Detail label="Assigned to" value={staffName(task.assignedTo)} />
        {task.assignedTo && (
          <Detail
            label="Staff profile"
            value={`${task.assignedTo.employeeNumber} · ${task.assignedTo.department.name} · ${task.assignedTo.jobTitle.name}`}
          />
        )}
        <Detail label="Created by" value={staffName(task.createdBy)} />
        <Detail label="Created" value={dateTime(task.createdAt)} />
        <Detail
          label="Reservation"
          value={task.reservation?.bookingReference ?? "No linked reservation"}
        />
        <div className="sm:col-span-2">
          <Detail label="Notes" value={task.notes || "No notes"} />
        </div>
        <div className="sm:col-span-2">
          <dt className="text-xs font-semibold text-muted-foreground">
            Saved materials
          </dt>
          {task.materials.length ? (
            <ul className="mt-2 space-y-1 text-sm">
              {task.materials.map(({ material, quantity }) => (
                <li
                  key={material.id}
                  className="flex justify-between gap-3 rounded-lg border border-border-soft bg-background px-3 py-2"
                >
                  <span>
                    {material.name} ({material.sku})
                  </span>
                  <span className="font-medium tabular-nums">
                    {quantity} {materialUnitLabel(material.unit)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-sm text-muted-foreground">
              No materials saved for this task.
            </p>
          )}
        </div>
        {task.roomMaterialTargets.length > 0 && (
          <div className="sm:col-span-2">
            <Detail
              label="Room material targets"
              value={task.roomMaterialTargets
                .map(
                  ({ materialId, quantity }) => `${materialId} · ${quantity}`,
                )
                .join(", ")}
            />
          </div>
        )}
        {canReadRoomInventory && (
          <div className="sm:col-span-2">
            <dt className="text-xs font-semibold text-muted-foreground">
              Room inventory
            </dt>
            {roomInventoryLoading ? (
              <p className="mt-1 text-sm text-muted-foreground">
                Loading room inventory…
              </p>
            ) : roomInventoryError ? (
              <p role="alert" className="mt-1 text-sm text-destructive">
                {roomInventoryError}
              </p>
            ) : roomInventory?.materials.length ? (
              <div className="mt-2 space-y-2">
                {roomInventory.materials.map((item) => (
                  <div
                    key={item.material.id}
                    className="rounded-lg border border-border-soft bg-background px-3 py-2 text-sm"
                  >
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="font-medium">
                        {item.material.name} ({item.material.sku})
                      </span>
                      <span className="tabular-nums">
                        Room {item.roomQuantity} / Target {item.targetQuantity}{" "}
                        {materialUnitLabel(item.material.unit)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Standard {item.standardQuantity} · Addition{" "}
                      {item.additionQuantity} · Shortage {item.shortage} ·
                      Excess {item.excess}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-sm text-muted-foreground">
                No room material targets or holdings are recorded.
              </p>
            )}
          </div>
        )}
        {task.dispositions.length > 0 && (
          <div className="sm:col-span-2">
            <Detail
              label="Completed dispositions"
              value={task.dispositions
                .map(
                  (disposition) =>
                    `${disposition.type.replaceAll("_", " ")} · ${disposition.quantity}`,
                )
                .join(", ")}
            />
          </div>
        )}
        {task.cancellationReason && (
          <div className="sm:col-span-2">
            <Detail
              label="Cancellation reason"
              value={task.cancellationReason}
            />
          </div>
        )}
      </dl>
      {task.needsReassignment && (
        <p
          role="alert"
          className="mt-5 rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning-foreground"
        >
          This assignee is no longer eligible. Reassign or cancel the task
          before starting or completing it.
        </p>
      )}
      <p className="mt-6 text-xs text-muted-foreground">
        The backend remains the source of truth for task transitions and room
        readiness.
      </p>
    </Dialog>
  );
}

type CompletionDraft = {
  type: HousekeepingTaskDispositionInput["type"];
  destinationLocation?: "LAUNDRY" | "MAINTENANCE";
  reason?: string;
};

type TaskHolding = {
  material: HousekeepingTaskMaterialSummary;
  holding: HousekeepingPreviewHolding;
};

function HousekeepingTaskCompletionDialog({
  task,
  onClose,
  onRun,
}: {
  task: HousekeepingTask;
  onClose: () => void;
  onRun: (
    operation: () => Promise<HousekeepingTask>,
    message: string,
  ) => Promise<boolean>;
}) {
  const [holdings, setHoldings] = useState<TaskHolding[]>([]);
  const [previewVersion, setPreviewVersion] = useState<number | null>(null);
  const [canComplete, setCanComplete] = useState(false);
  const [blockers, setBlockers] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, CompletionDraft>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const operationAttempt = useRef<IdempotencyAttempt | null>(null);

  useEffect(() => {
    let active = true;
    async function loadHoldings() {
      setLoading(true);
      setError(null);
      try {
        const result = await previewHousekeepingTaskCompletion(task.id);
        const next = result.outstandingHoldings.map((holding) => ({
          material: holding.material,
          holding,
        }));
        if (!active) return;
        setPreviewVersion(result.version);
        setCanComplete(result.canComplete);
        setBlockers(result.blockers.map((blocker) => blocker.message));
        setHoldings(next);
        setDrafts(
          Object.fromEntries(
            next.map(({ holding }) => [
              holding.id,
              { type: "RETURN_TO_STOCK" },
            ]),
          ),
        );
      } catch (caught) {
        if (active)
          setError(
            caught instanceof ApiRequestError
              ? caught.message
              : "Task completion preview could not be loaded. Please try again.",
          );
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadHoldings();
    return () => {
      active = false;
    };
  }, [task.id]);

  function updateDraft(id: string, patch: Partial<CompletionDraft>) {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], ...patch } as CompletionDraft,
    }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (loading || previewVersion === null) return;
    if (!canComplete) {
      setError(blockers[0] ?? "This task cannot be completed yet.");
      return;
    }
    const next: HousekeepingTaskDispositionInput[] = [];
    for (const { material, holding } of holdings) {
      const draft = drafts[holding.id];
      if (!draft) {
        setError("Choose a disposition for every issued holding.");
        return;
      }
      if (draft.type === "TRANSFER" && !draft.destinationLocation) {
        setError("Choose a transfer destination for every transfer.");
        return;
      }
      if (draft.type === "DISPOSE" && !draft.reason?.trim()) {
        setError("Enter a reason for every disposal.");
        return;
      }
      if (draft.type === "TRANSFER") {
        next.push({
          sourceHoldingId: holding.id,
          type: draft.type,
          quantity: holding.quantity,
          destinationLocation: draft.destinationLocation!,
          reason: draft.reason?.trim() || null,
        });
      } else if (draft.type === "DISPOSE") {
        next.push({
          sourceHoldingId: holding.id,
          type: draft.type,
          quantity: holding.quantity,
          reason: draft.reason!.trim(),
        });
      } else {
        next.push({
          sourceHoldingId: holding.id,
          type: draft.type,
          quantity: holding.quantity,
          reason: draft.reason?.trim() || null,
        });
      }
      if (material.kind === "REUSABLE" && draft.type === "CONSUME") {
        setError("Reusable materials cannot be consumed.");
        return;
      }
    }
    const fingerprint = JSON.stringify({
      dispositions: next,
      expectedVersion: previewVersion,
    });
    const attempt = getIdempotencyAttempt(
      operationAttempt.current,
      fingerprint,
    );
    operationAttempt.current = attempt;
    const input: CompleteHousekeepingTaskInput = {
      operationKey: attempt.key,
      expectedVersion: previewVersion,
      dispositions: next,
    };
    setBusy(true);
    try {
      await onRun(
        () => completeHousekeepingTask(task.id, input),
        "Task completed successfully.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Task completion failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Complete task"
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            onClick={onClose}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form="housekeeping-completion-form"
            disabled={busy || loading || !canComplete}
          >
            {busy ? "Completing…" : "Complete task"}
          </Button>
        </div>
      }
    >
      <form
        id="housekeeping-completion-form"
        onSubmit={submit}
        className="space-y-4"
      >
        <p className="text-sm text-muted-foreground">
          Settle every issued holding at its full quantity before completing
          this task. The backend applies all dispositions transactionally.
        </p>
        {loading ? (
          <p
            role="status"
            className="py-8 text-center text-sm text-muted-foreground"
          >
            Loading issued holdings…
          </p>
        ) : blockers.length > 0 ? (
          <div className="space-y-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning-foreground">
            {blockers.map((blocker) => (
              <p key={blocker}>{blocker}</p>
            ))}
          </div>
        ) : holdings.length === 0 ? (
          <p className="rounded-lg border border-border-soft bg-background p-3 text-sm text-muted-foreground">
            No outstanding material holdings. The task can be completed now.
          </p>
        ) : (
          <div className="space-y-3">
            {holdings.map(({ material, holding }) => {
              const draft = drafts[holding.id] ?? {
                type: "RETURN_TO_STOCK" as const,
              };
              const canKeep =
                holding.location === "ROOM" &&
                holding.accommodationUnitId === task.accommodationUnit.id;
              return (
                <div
                  key={holding.id}
                  className="rounded-xl border border-border bg-background p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold">{material.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {material.sku} · {holding.location}
                      </p>
                    </div>
                    <p className="font-medium tabular-nums">
                      {holding.quantity} {materialUnitLabel(material.unit)}
                    </p>
                  </div>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <Field label="Disposition" required>
                      <select
                        value={draft.type}
                        onChange={(event) =>
                          updateDraft(holding.id, {
                            type: event.target.value as CompletionDraft["type"],
                            destinationLocation: undefined,
                            reason: "",
                          })
                        }
                        className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                      >
                        <option value="RETURN_TO_STOCK">Return to stock</option>
                        {material.kind === "CONSUMABLE" && (
                          <option value="CONSUME">Consume</option>
                        )}
                        {canKeep && (
                          <option value="KEEP_IN_ROOM">Keep in room</option>
                        )}
                        {material.kind === "REUSABLE" && (
                          <option value="TRANSFER">Transfer</option>
                        )}
                        <option value="DISPOSE">Dispose</option>
                      </select>
                    </Field>
                    {draft.type === "TRANSFER" && (
                      <Field label="Processing destination" required>
                        <select
                          value={draft.destinationLocation ?? ""}
                          onChange={(event) =>
                            updateDraft(holding.id, {
                              destinationLocation: event.target.value as
                                "LAUNDRY" | "MAINTENANCE",
                            })
                          }
                          className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                        >
                          <option value="">Select destination</option>
                          <option value="LAUNDRY">Laundry</option>
                          <option value="MAINTENANCE">Maintenance</option>
                        </select>
                      </Field>
                    )}
                    {draft.type === "DISPOSE" && (
                      <Field label="Disposal reason" required>
                        <Input
                          value={draft.reason ?? ""}
                          maxLength={500}
                          onChange={(event) =>
                            updateDraft(holding.id, {
                              reason: event.target.value,
                            })
                          }
                        />
                      </Field>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}

function HousekeepingTaskMaterialsDialog({
  task,
  materials,
  onClose,
  onRun,
  isAdministrator,
}: {
  task: HousekeepingTask;
  materials: Array<{
    id: string;
    name: string;
    status: "ACTIVE" | "INACTIVE";
    unit: { code: string; symbol: string | null };
  }>;
  onClose: () => void;
  onRun: (
    operation: () => Promise<HousekeepingTask>,
    message: string,
  ) => Promise<boolean>;
  isAdministrator: boolean;
}) {
  const [lines, setLines] = useState(
    task.materials.map(({ material, quantity }) => ({
      materialId: material.id,
      quantity,
    })),
  );
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function validate(): string | null {
    if (
      lines.some(
        (line) =>
          !line.materialId ||
          materials.find((material) => material.id === line.materialId)
            ?.status !== "ACTIVE" ||
          !/^\d{1,11}(?:\.\d{1,3})?$/.test(line.quantity) ||
          Number(line.quantity) <= 0,
      )
    )
      return "Each task material needs an active material and a positive quantity.";
    if (new Set(lines.map((line) => line.materialId)).size !== lines.length)
      return "A material can appear only once in the task plan.";
    if (isAdministrator && !reason.trim())
      return "Enter a reason for this administrator amendment.";
    return null;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validate();
    setError(validationError);
    if (validationError) return;
    setBusy(true);
    try {
      const operation = isAdministrator
        ? () =>
            amendHousekeepingTaskRequirements(task.id, {
              materials: lines,
              reason: reason.trim(),
              expectedVersion: task.version,
            })
        : () => replaceHousekeepingTaskMaterials(task.id, { materials: lines });
      await onRun(operation, "Task materials updated successfully.");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Materials could not be updated.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Edit task materials"
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="task-materials-form" disabled={busy}>
            {busy ? "Saving…" : "Save materials"}
          </Button>
        </div>
      }
    >
      <form id="task-materials-form" onSubmit={submit} className="space-y-4">
        <p className="text-sm text-muted-foreground">
          This replaces the complete material plan for this pending task. It
          does not change any global template.
        </p>
        {task.roomMaterialTargets.length > 0 && (
          <p className="rounded-lg border border-warning/30 bg-warning/10 px-3 py-2 text-sm text-warning-foreground">
            Replacing this plan also removes its room-material inspection
            targets. Use this only when the task should become a flat work
            supply plan.
          </p>
        )}
        {lines.map((line, index) => (
          <div
            key={`${index}-${line.materialId}`}
            className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_auto]"
          >
            <select
              aria-label={`Task material ${index + 1}`}
              value={line.materialId}
              onChange={(event) =>
                setLines((current) =>
                  current.map((item, itemIndex) =>
                    itemIndex === index
                      ? { ...item, materialId: event.target.value }
                      : item,
                  ),
                )
              }
              className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            >
              <option value="">Select material</option>
              {materials.map((material) => (
                <option
                  key={material.id}
                  value={material.id}
                  disabled={material.status !== "ACTIVE"}
                >
                  {material.name} ({materialUnitLabel(material.unit)})
                </option>
              ))}
            </select>
            <Input
              aria-label={`Task material quantity ${index + 1}`}
              value={line.quantity}
              inputMode="decimal"
              onChange={(event) =>
                setLines((current) =>
                  current.map((item, itemIndex) =>
                    itemIndex === index
                      ? { ...item, quantity: event.target.value }
                      : item,
                  ),
                )
              }
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() =>
                setLines((current) =>
                  current.filter((_, itemIndex) => itemIndex !== index),
                )
              }
            >
              Remove
            </Button>
          </div>
        ))}
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() =>
            setLines((current) => [
              ...current,
              { materialId: "", quantity: "1" },
            ])
          }
        >
          Add material
        </Button>
        {isAdministrator && (
          <Field label="Amendment reason" required>
            <Input
              value={reason}
              maxLength={500}
              onChange={(event) => setReason(event.target.value)}
            />
          </Field>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}

function HousekeepingTaskStartDialog({
  task,
  onClose,
  onRun,
  onEditMaterials,
}: {
  task: HousekeepingTask;
  onClose: () => void;
  onRun: (
    operation: () => Promise<HousekeepingTask>,
    message: string,
  ) => Promise<boolean>;
  onEditMaterials: () => void;
}) {
  const [preview, setPreview] = useState<HousekeepingTaskStartPreview | null>(
    null,
  );
  const [inspection, setInspection] = useState<
    HousekeepingRoomInspectionInput[]
  >([]);
  const [shortages, setShortages] = useState<TaskMaterialShortage[] | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const operationAttempt = useRef<IdempotencyAttempt | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void previewStartHousekeepingTask(task.id)
      .then((result) => {
        if (!active) return;
        setPreview(result);
        setInspection(
          result.roomTargets.map((target) => ({
            materialId: target.materialId,
            usableQuantity: target.currentRoomQuantity,
            missingQuantity: "0",
            damagedQuantity: "0",
            note: null,
          })),
        );
      })
      .catch((caught) => {
        if (active)
          setError(
            caught instanceof ApiRequestError
              ? caught.message
              : "Task start preview could not be loaded.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [task.id]);

  const blockingMessages =
    preview?.blockers
      .filter((blocker) => blocker.code !== "ROOM_INSPECTION_REQUIRED")
      .map((blocker) => blocker.message) ?? [];

  function updateInspection(
    index: number,
    patch: Partial<HousekeepingRoomInspectionInput>,
  ) {
    setInspection((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setShortages(null);
    if (!preview) return;
    if (blockingMessages.length) {
      setError(blockingMessages[0]);
      return;
    }
    for (const target of preview.roomTargets) {
      const line = inspection.find(
        (item) => item.materialId === target.materialId,
      );
      if (
        !line ||
        !isNonNegativeQuantity(line.usableQuantity) ||
        !isNonNegativeQuantity(line.missingQuantity) ||
        !isNonNegativeQuantity(line.damagedQuantity) ||
        !quantitiesMatch(
          [line.usableQuantity, line.missingQuantity, line.damagedQuantity],
          target.targetQuantity,
        )
      ) {
        setError(
          "Usable, missing, and damaged quantities must be non-negative and add up to each room target.",
        );
        return;
      }
    }
    const fingerprint = JSON.stringify({
      inspection,
      expectedVersion: preview.version,
    });
    const attempt = getIdempotencyAttempt(
      operationAttempt.current,
      fingerprint,
    );
    operationAttempt.current = attempt;
    const input: StartHousekeepingTaskInput = {
      operationKey: attempt.key,
      expectedVersion: preview.version,
      inspection,
    };
    setBusy(true);
    try {
      await onRun(
        () => startHousekeepingTask(task.id, input),
        "Task started successfully.",
      );
    } catch (caught) {
      const nextShortages = parseTaskMaterialShortages(caught);
      if (nextShortages) {
        setShortages(nextShortages);
        setError(
          "The task cannot start because some required materials are insufficient.",
        );
      } else {
        setError(
          caught instanceof Error ? caught.message : "Task start failed.",
        );
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Start task"
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Close
          </Button>
          <Button
            type="submit"
            form="housekeeping-start-form"
            disabled={
              busy || loading || !preview || blockingMessages.length > 0
            }
          >
            {busy ? "Starting…" : "Start task"}
          </Button>
        </div>
      }
    >
      <form
        id="housekeeping-start-form"
        onSubmit={submit}
        className="space-y-4"
      >
        <p className="text-sm text-muted-foreground">
          Confirm room materials before the backend issues the saved task plan.
          Starting is atomic; unavailable stock is never issued partially.
        </p>
        {loading ? (
          <p
            role="status"
            className="py-8 text-center text-sm text-muted-foreground"
          >
            Loading start preview…
          </p>
        ) : error && !preview ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : preview ? (
          <>
            {preview.materials.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-semibold">Material availability</p>
                {preview.materials.map(
                  ({ material, required, available, shortage }) => (
                    <div
                      key={material.id}
                      className={`flex flex-wrap justify-between gap-3 rounded-lg border p-3 text-sm ${shortage !== "0" ? "border-destructive/40 bg-destructive/5" : "border-border bg-background"}`}
                    >
                      <span>
                        {material.name} ({material.sku}) ·{" "}
                        {materialUnitLabel(material.unit)}
                      </span>
                      <span className="tabular-nums">
                        Required {required} · Available {available}
                        {shortage !== "0" ? ` · Short ${shortage}` : ""}
                      </span>
                    </div>
                  ),
                )}
              </div>
            )}
            {preview.roomTargets.length > 0 && (
              <div className="space-y-3 rounded-xl border border-border bg-background p-3">
                <div>
                  <p className="text-sm font-semibold">
                    Room material inspection
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Enter quantities that add up to each target. Missing and
                    damaged values are recorded as inspection facts.
                  </p>
                </div>
                {preview.roomTargets.map((target, index) => {
                  const line = inspection[index];
                  const material = preview.materials.find(
                    (item) => item.material.id === target.materialId,
                  )?.material;
                  return (
                    <div
                      key={target.materialId}
                      className="space-y-2 rounded-lg border border-border-soft p-3"
                    >
                      <p className="text-sm font-medium">
                        {material?.name ?? target.materialId} · target{" "}
                        {target.targetQuantity} · current room{" "}
                        {target.currentRoomQuantity}
                      </p>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <Field label="Usable" required>
                          <Input
                            value={line?.usableQuantity ?? "0"}
                            inputMode="decimal"
                            onChange={(event) =>
                              updateInspection(index, {
                                usableQuantity: event.target.value,
                              })
                            }
                          />
                        </Field>
                        <Field label="Missing">
                          <Input
                            value={line?.missingQuantity ?? "0"}
                            inputMode="decimal"
                            onChange={(event) =>
                              updateInspection(index, {
                                missingQuantity: event.target.value,
                              })
                            }
                          />
                        </Field>
                        <Field label="Damaged">
                          <Input
                            value={line?.damagedQuantity ?? "0"}
                            inputMode="decimal"
                            onChange={(event) =>
                              updateInspection(index, {
                                damagedQuantity: event.target.value,
                              })
                            }
                          />
                        </Field>
                      </div>
                      <Field label="Note">
                        <Input
                          value={line?.note ?? ""}
                          maxLength={500}
                          onChange={(event) =>
                            updateInspection(index, {
                              note: event.target.value || null,
                            })
                          }
                        />
                      </Field>
                    </div>
                  );
                })}
              </div>
            )}
            {blockingMessages.length > 0 && (
              <div className="space-y-1 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning-foreground">
                {blockingMessages.map((message) => (
                  <p key={message}>{message}</p>
                ))}
              </div>
            )}
            {shortages && shortages.length > 0 && (
              <div className="space-y-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
                <p className="font-semibold text-destructive">
                  Materials are short. Restock or edit the task plan before
                  retrying.
                </p>
                {shortages.map((shortage) => (
                  <p key={shortage.materialId}>
                    {shortage.name} ({shortage.sku}): required{" "}
                    {shortage.required}, available {shortage.available}, short{" "}
                    {shortage.shortage} {materialUnitLabel(shortage.unit)}.
                  </p>
                ))}
                <div className="flex flex-wrap gap-2 pt-1">
                  <Button type="button" variant="secondary" onClick={onClose}>
                    Close and restock
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={onEditMaterials}
                  >
                    Edit task materials
                  </Button>
                </div>
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </>
        ) : null}
      </form>
    </Dialog>
  );
}

function HousekeepingTaskCancelDialog({
  task,
  onClose,
  onRun,
  isAdministrator,
}: {
  task: HousekeepingTask;
  onClose: () => void;
  onRun: (
    operation: () => Promise<HousekeepingTask>,
    message: string,
  ) => Promise<boolean>;
  isAdministrator: boolean;
}) {
  const [holdings, setHoldings] = useState<TaskHolding[]>([]);
  const [version, setVersion] = useState(task.version);
  const [drafts, setDrafts] = useState<Record<string, CompletionDraft>>({});
  const [reason, setReason] = useState("");
  const [verifyRoomReady, setVerifyRoomReady] = useState(false);
  const [readinessReason, setReadinessReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const operationAttempt = useRef<IdempotencyAttempt | null>(null);

  useEffect(() => {
    let active = true;
    void previewHousekeepingTaskCompletion(task.id)
      .then((result) => {
        if (!active) return;
        setVersion(result.version);
        const next = result.outstandingHoldings.map((holding) => ({
          material: holding.material,
          holding,
        }));
        setHoldings(next);
        setDrafts(
          Object.fromEntries(
            next.map(({ holding }) => [
              holding.id,
              { type: "RETURN_TO_STOCK" },
            ]),
          ),
        );
      })
      .catch((caught) => {
        if (active)
          setError(
            caught instanceof ApiRequestError
              ? caught.message
              : "Issued holdings could not be loaded.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [task.id]);

  function updateDraft(id: string, patch: Partial<CompletionDraft>) {
    setDrafts((current) => ({
      ...current,
      [id]: { ...current[id], ...patch } as CompletionDraft,
    }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!reason.trim()) {
      setError("A cancellation reason is required.");
      return;
    }
    if (verifyRoomReady && !readinessReason.trim()) {
      setError("Enter a reason for verifying room readiness.");
      return;
    }
    if (loading) return;
    const dispositions: HousekeepingTaskDispositionInput[] = [];
    for (const { material, holding } of holdings) {
      const draft = drafts[holding.id];
      if (!draft) {
        setError("Choose a disposition for every issued holding.");
        return;
      }
      if (draft.type === "TRANSFER" && !draft.destinationLocation) {
        setError("Choose a transfer destination for every transfer.");
        return;
      }
      if (draft.type === "DISPOSE" && !draft.reason?.trim()) {
        setError("Enter a reason for every disposal.");
        return;
      }
      if (material.kind === "REUSABLE" && draft.type === "CONSUME") {
        setError("Reusable materials cannot be consumed.");
        return;
      }
      dispositions.push({
        sourceHoldingId: holding.id,
        type: draft.type,
        quantity: holding.quantity,
        ...(draft.type === "TRANSFER"
          ? {
              destinationLocation: draft.destinationLocation!,
              reason: draft.reason?.trim() || null,
            }
          : draft.type === "DISPOSE"
            ? { reason: draft.reason!.trim() }
            : { reason: draft.reason?.trim() || null }),
      } as HousekeepingTaskDispositionInput);
    }
    const fingerprint = JSON.stringify({
      reason: reason.trim(),
      dispositions,
      verifyRoomReady,
      readinessReason: readinessReason.trim(),
      expectedVersion: version,
    });
    const attempt = getIdempotencyAttempt(
      operationAttempt.current,
      fingerprint,
    );
    operationAttempt.current = attempt;
    const input: CancelHousekeepingTaskInput = {
      operationKey: attempt.key,
      expectedVersion: version,
      reason: reason.trim(),
      dispositions,
      verifyRoomReady,
      ...(verifyRoomReady ? { readinessReason: readinessReason.trim() } : {}),
    };
    setBusy(true);
    try {
      await onRun(
        () => cancelHousekeepingTask(task.id, input),
        "Task cancelled successfully.",
      );
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Task cancellation failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Cancel task"
      onClose={onClose}
      size="lg"
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Close
          </Button>
          <Button
            type="submit"
            form="housekeeping-cancel-form"
            variant="danger"
            disabled={busy || loading}
          >
            {busy ? "Cancelling…" : "Cancel task"}
          </Button>
        </div>
      }
    >
      <form
        id="housekeeping-cancel-form"
        onSubmit={submit}
        className="space-y-4"
      >
        <Field label="Cancellation reason" required>
          <textarea
            value={reason}
            maxLength={500}
            rows={3}
            onChange={(event) => setReason(event.target.value)}
            className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
          />
        </Field>
        {loading ? (
          <p
            role="status"
            className="py-6 text-center text-sm text-muted-foreground"
          >
            Loading issued holdings…
          </p>
        ) : holdings.length > 0 ? (
          <div className="space-y-3 rounded-xl border border-border bg-background p-3">
            <p className="text-sm font-semibold">Settle issued holdings</p>
            {holdings.map(({ material, holding }) => {
              const draft = drafts[holding.id] ?? {
                type: "RETURN_TO_STOCK" as const,
              };
              const canKeep =
                holding.location === "ROOM" &&
                holding.accommodationUnitId === task.accommodationUnit.id;
              return (
                <div
                  key={holding.id}
                  className="rounded-lg border border-border-soft p-3"
                >
                  <div className="flex flex-wrap justify-between gap-2 text-sm">
                    <span>
                      {material.name} ({material.sku}) · {holding.location}
                    </span>
                    <span className="font-medium tabular-nums">
                      {holding.quantity} {materialUnitLabel(material.unit)}
                    </span>
                  </div>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <Field label="Disposition" required>
                      <select
                        value={draft.type}
                        onChange={(event) =>
                          updateDraft(holding.id, {
                            type: event.target.value as CompletionDraft["type"],
                            destinationLocation: undefined,
                            reason: "",
                          })
                        }
                        className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                      >
                        <option value="RETURN_TO_STOCK">Return to stock</option>
                        {material.kind === "CONSUMABLE" && (
                          <option value="CONSUME">Consume</option>
                        )}
                        {canKeep && (
                          <option value="KEEP_IN_ROOM">Keep in room</option>
                        )}
                        {material.kind === "REUSABLE" && (
                          <option value="TRANSFER">Transfer</option>
                        )}
                        <option value="DISPOSE">Dispose</option>
                      </select>
                    </Field>
                    {draft.type === "TRANSFER" && (
                      <Field label="Processing destination" required>
                        <select
                          value={draft.destinationLocation ?? ""}
                          onChange={(event) =>
                            updateDraft(holding.id, {
                              destinationLocation: event.target.value as
                                "LAUNDRY" | "MAINTENANCE",
                            })
                          }
                          className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                        >
                          <option value="">Select destination</option>
                          <option value="LAUNDRY">Laundry</option>
                          <option value="MAINTENANCE">Maintenance</option>
                        </select>
                      </Field>
                    )}
                    {draft.type === "DISPOSE" && (
                      <Field label="Disposal reason" required>
                        <Input
                          value={draft.reason ?? ""}
                          maxLength={500}
                          onChange={(event) =>
                            updateDraft(holding.id, {
                              reason: event.target.value,
                            })
                          }
                        />
                      </Field>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="rounded-lg border border-border-soft bg-background p-3 text-sm text-muted-foreground">
            No outstanding issued holdings need settlement.
          </p>
        )}
        {isAdministrator && (
          <div className="space-y-3 rounded-xl border border-border bg-background p-3">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={verifyRoomReady}
                onChange={(event) => setVerifyRoomReady(event.target.checked)}
              />
              Verify the room is ready after cancellation
            </label>
            {verifyRoomReady && (
              <Field label="Readiness reason" required>
                <Input
                  value={readinessReason}
                  maxLength={500}
                  onChange={(event) => setReadinessReason(event.target.value)}
                />
              </Field>
            )}
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}

function HousekeepingTaskActionDialog({
  action,
  units,
  staff,
  taskTypes,
  materials,
  onClose,
  onRun,
}: {
  action: TaskAction;
  units: Array<{
    id: string;
    name: string;
    code: string;
    accommodationType: { name: string };
  }>;
  staff: HousekeepingAssignee[];
  taskTypes: HousekeepingTaskType[];
  materials: HousekeepingMaterial[];
  onClose: () => void;
  onRun: (
    operation: () => Promise<HousekeepingTask>,
    message: string,
  ) => Promise<boolean>;
}) {
  const task = action.type === "create" ? null : action.task;
  const [unitId, setUnitId] = useState("");
  const [taskTypeId, setTaskTypeId] = useState("");
  const [priority, setPriority] = useState<HousekeepingTaskPriority>("NORMAL");
  const [notes, setNotes] = useState("");
  const [materialLines, setMaterialLines] = useState<
    Array<{ materialId: string; quantity: string }>
  >([]);
  const [assigneeId, setAssigneeId] = useState(task?.assignedTo?.id ?? "");
  const [unassign, setUnassign] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedTaskType =
    taskTypes.find((candidate) => candidate.id === taskTypeId) ??
    taskTypes.find((candidate) => candidate.code === "GENERAL");

  const title = {
    create: "Create cleaning task",
    claim: "Claim task",
    assign: "Assign task",
    start: "Start task",
    complete: "Complete task",
    cancel: "Cancel task",
    materials: "Edit task materials",
  }[action.type];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    let operation: (() => Promise<HousekeepingTask>) | null = null;
    let message = "";
    if (action.type === "create") {
      if (!unitId) {
        setError("Select a physical unit.");
        return;
      }
      if (
        materialLines.some(
          (line) =>
            !line.materialId ||
            materials.find((material) => material.id === line.materialId)
              ?.status !== "ACTIVE" ||
            !/^\d{1,11}(?:\.\d{1,3})?$/.test(line.quantity) ||
            Number(line.quantity) <= 0,
        )
      ) {
        setError(
          "Each additional material needs an active material and a positive quantity.",
        );
        return;
      }
      if (
        new Set(materialLines.map((line) => line.materialId)).size !==
        materialLines.length
      ) {
        setError("An additional material can appear only once.");
        return;
      }
      operation = () =>
        createHousekeepingTask({
          accommodationUnitId: unitId,
          taskTypeId: taskTypeId || undefined,
          priority,
          notes: notes.trim() || null,
          additionalMaterials: materialLines.length ? materialLines : undefined,
        });
      message = "Housekeeping task created successfully.";
    }
    if (action.type === "claim") {
      operation = () => claimHousekeepingTask(action.task.id);
      message = "Task claimed successfully.";
    }
    if (action.type === "assign") {
      if (!unassign && !assigneeId) {
        setError("Select a staff member or choose unassign.");
        return;
      }
      operation = () =>
        assignHousekeepingTask(action.task.id, {
          assignedToStaffId: unassign ? null : assigneeId,
        });
      message = unassign
        ? "Task assignee removed successfully."
        : "Task assignee updated successfully.";
    }
    if (!operation) return;
    setBusy(true);
    try {
      await onRun(operation, message);
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Task update failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog title={title} onClose={onClose} size="lg">
      <form className="space-y-4" onSubmit={submit}>
        {task && (
          <p className="text-sm leading-6 text-muted-foreground">
            {task.accommodationUnit.name} ({task.accommodationUnit.code})
          </p>
        )}
        {action.type === "create" && (
          <>
            <Field label="Physical unit" required>
              <select
                value={unitId}
                onChange={(event) => setUnitId(event.target.value)}
                required
                className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              >
                <option value="">Select a unit</option>
                {units.map((unit) => (
                  <option key={unit.id} value={unit.id}>
                    {unit.name} ({unit.code}) — {unit.accommodationType.name}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-muted-foreground">
                {units.length
                  ? "Only the selected unit ID is sent to the backend."
                  : "No units are available. You may need accommodation read access to load this list."}
              </p>
            </Field>
            <Field label="Priority">
              <select
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as HousekeepingTaskPriority)
                }
                className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              >
                {Object.entries(priorityLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Task type">
              <select
                value={taskTypeId}
                onChange={(event) => setTaskTypeId(event.target.value)}
                className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              >
                <option value="">General</option>
                {taskTypes.map((taskType) => (
                  <option key={taskType.id} value={taskType.id}>
                    {taskType.name} ({taskType.code})
                  </option>
                ))}
              </select>
            </Field>
            <div className="rounded-xl border border-border bg-background p-3">
              <p className="text-[12.5px] font-semibold text-foreground-soft">
                Materials used when the task starts
              </p>
              {selectedTaskType?.materials.length ? (
                <ul className="mt-2 space-y-2 text-sm">
                  {selectedTaskType.materials.map(({ material, quantity }) => (
                    <li
                      key={material.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border-soft bg-surface px-3 py-2"
                    >
                      <span>
                        {material.name} ({material.sku})
                      </span>
                      <span className="font-medium tabular-nums">
                        {quantity} {materialUnitLabel(material.unit)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">
                  No materials are configured for this task type.
                </p>
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                These materials are issued automatically when the task starts.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-background p-3">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[12.5px] font-semibold text-foreground-soft">
                    Additional materials
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    These are added to the task snapshot and issued when it
                    starts.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setMaterialLines((current) => [
                      ...current,
                      { materialId: "", quantity: "1" },
                    ])
                  }
                >
                  Add material
                </Button>
              </div>
              {materialLines.length ? (
                <div className="space-y-2">
                  {materialLines.map((line, index) => (
                    <div
                      key={`${index}-${line.materialId}`}
                      className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_auto]"
                    >
                      <select
                        aria-label={`Additional material ${index + 1}`}
                        value={line.materialId}
                        onChange={(event) =>
                          setMaterialLines((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, materialId: event.target.value }
                                : item,
                            ),
                          )
                        }
                        className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] text-foreground outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                      >
                        <option value="">Select material</option>
                        {materials.map((material) => (
                          <option
                            key={material.id}
                            value={material.id}
                            disabled={material.status !== "ACTIVE"}
                          >
                            {material.name} ({materialUnitLabel(material.unit)})
                            {material.status === "ACTIVE" ? "" : " — inactive"}
                          </option>
                        ))}
                      </select>
                      <Input
                        aria-label={`Additional quantity ${index + 1}`}
                        value={line.quantity}
                        inputMode="decimal"
                        onChange={(event) =>
                          setMaterialLines((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, quantity: event.target.value }
                                : item,
                            ),
                          )
                        }
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setMaterialLines((current) =>
                            current.filter(
                              (_, itemIndex) => itemIndex !== index,
                            ),
                          )
                        }
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  No task-specific additional materials.
                </p>
              )}
            </div>
            <Field label="Notes">
              <textarea
                value={notes}
                maxLength={2000}
                rows={4}
                onChange={(event) => setNotes(event.target.value)}
                className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              />
            </Field>
          </>
        )}
        {action.type === "assign" && (
          <>
            <Field label="Assign staff" required={!unassign}>
              <select
                value={assigneeId}
                disabled={unassign}
                onChange={(event) => setAssigneeId(event.target.value)}
                required={!unassign}
                className="w-full rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="">Select staff</option>
                {staff.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.firstName} {person.lastName} (
                    {person.employeeNumber} · {person.department.name})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-muted-foreground">
                {staff.length
                  ? "Availability warnings are informational; the backend validates assignment eligibility."
                  : "No eligible staff profiles are available in your assignment scope."}
              </p>
              {!unassign &&
              assigneeId &&
              staff.find((person) => person.id === assigneeId)
                ?.availabilityWarnings.length ? (
                <p className="mt-1 text-xs text-warning-foreground">
                  Availability:{" "}
                  {staff
                    .find((person) => person.id === assigneeId)
                    ?.availabilityWarnings.join(", ")}
                </p>
              ) : null}
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={unassign}
                onChange={(event) => setUnassign(event.target.checked)}
              />
              Remove the current assignee
            </label>
          </>
        )}
        {action.type === "claim" && (
          <p className="text-sm leading-6 text-muted-foreground">
            Claim this open task for your signed-in staff account.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-border pt-5">
          <Button
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Working…" : title}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function Detail({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-foreground">{value}</dd>
    </div>
  );
}
