import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  AssignHousekeepingTaskInput,
  CreateHousekeepingTaskInput,
  HousekeepingPagination,
  HousekeepingStaffSummary,
  HousekeepingTask,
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

function parseStaffSummary(value: unknown): HousekeepingStaffSummary {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.firstName !== "string" ||
    typeof value.lastName !== "string" ||
    typeof value.role !== "string"
  )
    invalidResponse();
  return value as unknown as HousekeepingStaffSummary;
}

function parseNullableStaffSummary(
  value: unknown,
): HousekeepingStaffSummary | null {
  return value === null ? null : parseStaffSummary(value);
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
    reservation: reservation as HousekeepingTask["reservation"],
    assignedTo: parseNullableStaffSummary(value.assignedTo),
    createdBy: parseStaffSummary(value.createdBy),
    startedBy: parseNullableStaffSummary(value.startedBy),
    completedBy: parseNullableStaffSummary(value.completedBy),
    cancelledBy: parseNullableStaffSummary(value.cancelledBy),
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
): Promise<HousekeepingTask> {
  return parseHousekeepingTask(
    await apiRequest<unknown>(taskPath(id, "/complete"), { method: "POST" }),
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
