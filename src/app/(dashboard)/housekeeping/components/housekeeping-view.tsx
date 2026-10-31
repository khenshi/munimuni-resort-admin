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
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { useSearchParams } from "next/navigation";

import { useAuth } from "@/components/auth/auth-provider";
import { ApiRequestError } from "@/lib/api";
import { listAccommodationUnits } from "@/lib/accommodations/accommodations-api";
import type { AccommodationUnit } from "@/lib/accommodations/types";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  assignHousekeepingTask,
  cancelHousekeepingTask,
  claimHousekeepingTask,
  completeHousekeepingTask,
  createHousekeepingTask,
  getHousekeepingTask,
  listHousekeepingMaterials,
  listHousekeepingAssignees,
  listHousekeepingTaskTypes,
  listHousekeepingTasks,
  startHousekeepingTask,
  type CompleteHousekeepingTaskInput,
  type HousekeepingMaterial,
  type HousekeepingTaskType,
  type HousekeepingTaskDispositionInput,
} from "@/lib/housekeeping";
import { listReservations } from "@/lib/reservations/reservations-api";
import type { StaffReservation } from "@/lib/reservations/types";
import type {
  HousekeepingAssignee,
  HousekeepingTask,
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
      type: "claim" | "assign" | "start" | "complete" | "cancel";
      task: HousekeepingTask;
    };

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

export function HousekeepingView() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const notificationTaskId = searchParams?.get("taskId") ?? null;
  const [items, setItems] = useState<HousekeepingTask[]>([]);
  const [query, setQuery] = useState<HousekeepingTaskListQuery>({
    page: 1,
    limit: DEFAULT_PAGE_SIZE,
  });
  const [draft, setDraft] = useState<HousekeepingTaskListQuery>(query);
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

  const loadTasks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await listHousekeepingTasks(query);
      setItems(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setIsLoading(false);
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
      ]);
      if (!active) return;
      const [units, staff, reservations, taskTypes] = lookups;
      if (units.status === "fulfilled" && units.value)
        setLookupUnits(units.value.data);
      if (staff.status === "fulfilled" && staff.value)
        setLookupStaff(staff.value.data);
      if (reservations.status === "fulfilled" && reservations.value)
        setLookupReservations(reservations.value.data);
      if (taskTypes.status === "fulfilled" && taskTypes.value)
        setLookupTaskTypes(taskTypes.value.data);
      if (lookups.some((result) => result.status === "rejected"))
        setLookupNotice(
          "Some filter options could not be loaded. Your current task results remain available.",
        );
    }
    void loadLookups();
    return () => {
      active = false;
    };
  }, [canAssign, canReadAccommodations, canReadReservations]);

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

  function updateDraft<Key extends keyof HousekeepingTaskListQuery>(
    key: Key,
    value: HousekeepingTaskListQuery[Key],
  ) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function assignmentFilterValue(value: HousekeepingTaskListQuery): string {
    if (value.assignedToStaffId) return `staff:${value.assignedToStaffId}`;
    if (value.mine) return "mine";
    if (value.unassigned) return "unassigned";
    if (value.needsReassignment) return "needs-reassignment";
    return "";
  }

  function updateAssignmentFilter(value: string) {
    setDraft((current) => {
      const next: HousekeepingTaskListQuery = {
        ...current,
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

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuery({
      ...draft,
      accommodationUnitId: draft.accommodationUnitId?.trim() || undefined,
      assignedToStaffId: draft.assignedToStaffId?.trim() || undefined,
      reservationId: draft.reservationId?.trim() || undefined,
      page: 1,
      limit: query.limit ?? DEFAULT_PAGE_SIZE,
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
      throw new Error(mutationError(caught));
    }
  }

  const page = query.page ?? 1;
  const pageSize = query.limit ?? DEFAULT_PAGE_SIZE;
  return (
    <div>
      <PageHeader
        title="Rooms & tasks"
        description="Assign cleaning tasks and track room readiness."
      >
        {canCreate && (
          <Button onClick={() => setAction({ type: "create" })}>
            Create cleaning task
          </Button>
        )}
      </PageHeader>
      <HousekeepingSectionNav active="tasks" />
      {notice && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-primary/20 bg-primary-soft px-4 py-3 text-sm"
        >
          {notice}
        </p>
      )}
      <Card>
        <form onSubmit={applyFilters} className="grid gap-3 lg:grid-cols-3">
          <Field label="Status">
            <select
              value={draft.status ?? ""}
              onChange={(event) =>
                updateDraft(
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
          <Field label="Priority">
            <select
              value={draft.priority ?? ""}
              onChange={(event) =>
                updateDraft(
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
              value={draft.source ?? ""}
              onChange={(event) =>
                updateDraft(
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
              value={draft.taskTypeId ?? ""}
              onChange={(event) =>
                updateDraft("taskTypeId", event.target.value || undefined)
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
          <Field label="Unit">
            <select
              value={draft.accommodationUnitId ?? ""}
              onChange={(event) =>
                updateDraft("accommodationUnitId", event.target.value)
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
              value={assignmentFilterValue(draft)}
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
          <Field label="Reservation">
            <select
              value={draft.reservationId ?? ""}
              onChange={(event) =>
                updateDraft("reservationId", event.target.value)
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
          <div className="flex items-end gap-2 lg:col-span-3">
            <Button type="submit" variant="primary">
              Search
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                const reset = { page: 1, limit: pageSize };
                setDraft(reset);
                setQuery(reset);
              }}
            >
              Clear filters
            </Button>
          </div>
        </form>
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
              setDraft((current) => ({ ...current, page: 1, limit: size }));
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
        ) : (
          <HousekeepingTaskActionDialog
            action={action}
            units={unitOptions}
            staff={staffOptions}
            taskTypes={lookupTaskTypes}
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
  onAction,
}: {
  task: HousekeepingTask;
  onClose: () => void;
  canUpdate: boolean;
  canAssign: boolean;
  canCancel: boolean;
  onAction: (action: Exclude<TaskAction["type"], "create">) => void;
}) {
  const open = task.status === "PENDING" || task.status === "IN_PROGRESS";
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
  material: HousekeepingMaterial;
  holding: HousekeepingMaterial["holdings"][number];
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
  const [drafts, setDrafts] = useState<Record<string, CompletionDraft>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadHoldings() {
      setLoading(true);
      setError(null);
      try {
        const first = await listHousekeepingMaterials({ page: 1, limit: 100 });
        const remaining = await Promise.all(
          Array.from(
            { length: Math.max(0, first.pagination.totalPages - 1) },
            (_, index) =>
              listHousekeepingMaterials({ page: index + 2, limit: 100 }),
          ),
        );
        const materials = [first, ...remaining].flatMap((page) => page.data);
        const next = materials.flatMap((material) =>
          material.holdings
            .filter(
              (holding) =>
                holding.housekeepingTaskId === task.id &&
                holding.quantity.trim() !== "0",
            )
            .map((holding) => ({ material, holding })),
        );
        if (!active) return;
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
              : "Task holdings could not be loaded. Please try again.",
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
    if (loading) return;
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
    const input: CompleteHousekeepingTaskInput = { dispositions: next };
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
            disabled={busy || loading}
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
                        {material.sku} ·{" "}
                        {holding.accommodationUnit?.name ?? holding.location}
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

function HousekeepingTaskActionDialog({
  action,
  units,
  staff,
  taskTypes,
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
  const [assigneeId, setAssigneeId] = useState(task?.assignedTo?.id ?? "");
  const [unassign, setUnassign] = useState(false);
  const [reason, setReason] = useState("");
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
      operation = () =>
        createHousekeepingTask({
          accommodationUnitId: unitId,
          taskTypeId: taskTypeId || undefined,
          priority,
          notes: notes.trim() || null,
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
    if (action.type === "start") {
      operation = () => startHousekeepingTask(action.task.id);
      message = "Task started successfully.";
    }
    if (action.type === "complete") {
      operation = () => completeHousekeepingTask(action.task.id);
      message = "Task completed successfully.";
    }
    if (action.type === "cancel") {
      if (!reason.trim()) {
        setError("A cancellation reason is required.");
        return;
      }
      operation = () => cancelHousekeepingTask(action.task.id, reason.trim());
      message = "Task cancelled successfully.";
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
        {action.type === "start" && (
          <p className="text-sm leading-6 text-muted-foreground">
            Start this task. The backend verifies its current assignee and state
            before making the room cleaning status active.
          </p>
        )}
        {action.type === "complete" && (
          <p className="text-sm leading-6 text-muted-foreground">
            Complete this task. The backend updates the physical unit to clean
            only when the task transition is valid.
          </p>
        )}
        {action.type === "cancel" && (
          <Field label="Cancellation reason" required>
            <textarea
              value={reason}
              maxLength={500}
              rows={3}
              required
              onChange={(event) => setReason(event.target.value)}
              className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2.25 text-[13.5px] outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
            />
          </Field>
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
