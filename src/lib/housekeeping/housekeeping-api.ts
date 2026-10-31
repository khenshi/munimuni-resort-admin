import { ApiRequestError, apiRequest } from "@/lib/api";
import { parseHousekeepingTaskTypeSummary } from "./task-types-api";
import type {
  AssignHousekeepingTaskInput,
  CompleteHousekeepingTaskInput,
  CreateHousekeepingTaskInput,
  HousekeepingTaskDisposition,
  HousekeepingTaskDispositionType,
  HousekeepingPagination,
  HousekeepingAssignee,
  HousekeepingAssigneeSummary,
  HousekeepingAvailabilityWarning,
  HousekeepingTask,
  HousekeepingTaskActorSummary,
  HousekeepingTaskList,
  HousekeepingTaskListQuery,
  HousekeepingTaskPriority,
  HousekeepingTaskSource,
  HousekeepingTaskStatus,
} from "./types";

const sources: HousekeepingTaskSource[] = ["CHECKOUT", "MANUAL"];
const statuses: HousekeepingTaskStatus[] = [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
];
const priorities: HousekeepingTaskPriority[] = [
  "LOW",
  "NORMAL",
  "HIGH",
  "URGENT",
];
const dispositionTypes: HousekeepingTaskDispositionType[] = [
  "CONSUME",
  "RETURN_TO_STOCK",
  "KEEP_IN_ROOM",
  "TRANSFER",
  "DISPOSE",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected housekeeping response.",
  });
}

function parseTaskActorSummary(value: unknown): HousekeepingTaskActorSummary {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.firstName !== "string" ||
    typeof value.lastName !== "string" ||
    typeof value.role !== "string"
  )
    invalidResponse();
  return value as unknown as HousekeepingTaskActorSummary;
}

function parseNullableTaskActorSummary(
  value: unknown,
): HousekeepingTaskActorSummary | null {
  return value === null ? null : parseTaskActorSummary(value);
}

function parseAssigneeSummary(value: unknown): HousekeepingAssigneeSummary {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.employeeNumber !== "string" ||
    typeof value.firstName !== "string" ||
    typeof value.lastName !== "string" ||
    !isRecord(value.department) ||
    typeof value.department.id !== "string" ||
    typeof value.department.name !== "string" ||
    !isRecord(value.jobTitle) ||
    typeof value.jobTitle.id !== "string" ||
    typeof value.jobTitle.name !== "string"
  )
    invalidResponse();
  return value as unknown as HousekeepingAssigneeSummary;
}

function parseNullableAssigneeSummary(
  value: unknown,
): HousekeepingAssigneeSummary | null {
  return value === null ? null : parseAssigneeSummary(value);
}

function parseDisposition(value: unknown): HousekeepingTaskDisposition {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.sourceHoldingId !== "string" ||
    typeof value.materialId !== "string" ||
    !dispositionTypes.includes(value.type as HousekeepingTaskDispositionType) ||
    typeof value.quantity !== "string" ||
    !/^\d{1,20}(?:\.\d{1,3})?$/.test(value.quantity) ||
    !(
      value.destinationLocation === null ||
      ["ROOM", "GENERAL_USE", "LAUNDRY", "MAINTENANCE"].includes(
        value.destinationLocation as string,
      )
    ) ||
    !isNullableString(value.reason) ||
    typeof value.createdByUserId !== "string" ||
    typeof value.createdAt !== "string"
  )
    invalidResponse();
  return value as unknown as HousekeepingTaskDisposition;
}

export function parseHousekeepingTask(value: unknown): HousekeepingTask {
  if (
    !isRecord(value) ||
    !isRecord(value.accommodationUnit) ||
    !isRecord(value.accommodationUnit.accommodationType) ||
    typeof value.id !== "string" ||
    !sources.includes(value.source as HousekeepingTaskSource) ||
    !statuses.includes(value.status as HousekeepingTaskStatus) ||
    !priorities.includes(value.priority as HousekeepingTaskPriority) ||
    !Array.isArray(value.dispositions) ||
    !isNullableString(value.notes) ||
    !isNullableString(value.cancellationReason) ||
    typeof value.accommodationUnit.id !== "string" ||
    typeof value.accommodationUnit.code !== "string" ||
    typeof value.accommodationUnit.name !== "string" ||
    !["ACTIVE", "INACTIVE", "MAINTENANCE"].includes(
      String(value.accommodationUnit.status),
    ) ||
    typeof value.accommodationUnit.accommodationType.id !== "string" ||
    typeof value.accommodationUnit.accommodationType.name !== "string" ||
    !isNullableString(value.startedAt) ||
    !isNullableString(value.completedAt) ||
    !isNullableString(value.cancelledAt) ||
    typeof value.needsReassignment !== "boolean" ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string"
  )
    invalidResponse();

  const reservation = value.reservation;
  if (!(
    reservation === null ||
    (isRecord(reservation) &&
      typeof reservation.id === "string" &&
      typeof reservation.bookingReference === "string" &&
      typeof reservation.status === "string")
  ))
    invalidResponse();

  return {
    ...(value as unknown as HousekeepingTask),
    taskType:
      value.taskType === null
        ? null
        : parseHousekeepingTaskTypeSummary(value.taskType),
    dispositions: value.dispositions.map(parseDisposition),
    reservation: reservation as HousekeepingTask["reservation"],
    assignedTo: parseNullableAssigneeSummary(value.assignedTo),
    createdBy: parseTaskActorSummary(value.createdBy),
    startedBy: parseNullableTaskActorSummary(value.startedBy),
    completedBy: parseNullableTaskActorSummary(value.completedBy),
    cancelledBy: parseNullableTaskActorSummary(value.cancelledBy),
  };
}

function parseAssignee(value: unknown): HousekeepingAssignee {
  const summary = parseAssigneeSummary(value);
  if (
    !isRecord(value) ||
    !Number.isInteger(value.openTaskCount) ||
    (value.openTaskCount as number) < 0 ||
    !Array.isArray(value.availabilityWarnings) ||
    !value.availabilityWarnings.every((warning) =>
      [
        "APPROVED_LEAVE",
        "DAY_OFF",
        "NO_CURRENT_SHIFT",
        "ABSENT_ATTENDANCE",
        "EXCUSED_ATTENDANCE",
      ].includes(String(warning)),
    ) ||
    !(
      value.currentShift === null ||
      (isRecord(value.currentShift) &&
        typeof value.currentShift.startsAt === "string" &&
        typeof value.currentShift.endsAt === "string")
    )
  )
    invalidResponse();

  return {
    ...summary,
    openTaskCount: value.openTaskCount as number,
    currentShift: value.currentShift as HousekeepingAssignee["currentShift"],
    availabilityWarnings:
      value.availabilityWarnings as HousekeepingAvailabilityWarning[],
  };
}

export async function listHousekeepingAssignees(
  query: {
    page?: number;
    limit?: number;
    search?: string;
    departmentId?: string;
  } = {},
): Promise<{
  data: HousekeepingAssignee[];
  pagination: HousekeepingPagination;
}> {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.departmentId) params.set("departmentId", query.departmentId);
  const suffix = params.size ? `?${params.toString()}` : "";
  const value = await apiRequest<unknown>(`/housekeeping/assignees${suffix}`);
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return {
    data: value.data.map(parseAssignee),
    pagination: parsePagination(value.pagination),
  };
}

function parsePagination(value: unknown): HousekeepingPagination {
  if (
    !isRecord(value) ||
    !["page", "limit", "total", "totalPages"].every(
      (key) => typeof value[key] === "number",
    )
  )
    invalidResponse();
  return value as unknown as HousekeepingPagination;
}

export function parseHousekeepingTaskList(
  value: unknown,
): HousekeepingTaskList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return {
    data: value.data.map(parseHousekeepingTask),
    pagination: parsePagination(value.pagination),
  };
}

function taskPath(id: string, suffix = ""): string {
  return `/housekeeping/tasks/${encodeURIComponent(id)}${suffix}`;
}

export async function listHousekeepingTasks(
  query: HousekeepingTaskListQuery = {},
): Promise<HousekeepingTaskList> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const suffix = params.size ? `?${params.toString()}` : "";
  return parseHousekeepingTaskList(
    await apiRequest<unknown>(`/housekeeping/tasks${suffix}`),
  );
}

export async function getHousekeepingTask(
  id: string,
): Promise<HousekeepingTask> {
  return parseHousekeepingTask(await apiRequest<unknown>(taskPath(id)));
}

export async function createHousekeepingTask(
  input: CreateHousekeepingTaskInput,
): Promise<HousekeepingTask> {
  return parseHousekeepingTask(
    await apiRequest<unknown>("/housekeeping/tasks", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function claimHousekeepingTask(
  id: string,
): Promise<HousekeepingTask> {
  return parseHousekeepingTask(
    await apiRequest<unknown>(taskPath(id, "/claim"), { method: "POST" }),
  );
}

export async function assignHousekeepingTask(
  id: string,
  input: AssignHousekeepingTaskInput,
): Promise<HousekeepingTask> {
  return parseHousekeepingTask(
    await apiRequest<unknown>(taskPath(id, "/assignee"), {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function startHousekeepingTask(
  id: string,
): Promise<HousekeepingTask> {
  return parseHousekeepingTask(
    await apiRequest<unknown>(taskPath(id, "/start"), { method: "POST" }),
  );
}

export async function completeHousekeepingTask(
  id: string,
  input: CompleteHousekeepingTaskInput = {},
): Promise<HousekeepingTask> {
  return parseHousekeepingTask(
    await apiRequest<unknown>(taskPath(id, "/complete"), {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function cancelHousekeepingTask(
  id: string,
  reason: string,
): Promise<HousekeepingTask> {
  return parseHousekeepingTask(
    await apiRequest<unknown>(taskPath(id, "/cancel"), {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
  );
}
