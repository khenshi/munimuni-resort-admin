import {
  parseInventoryLocation,
  parseMaterialBalance,
} from "./material-balances-api";
import { ApiRequestError, apiRequest } from "@/lib/api";
import { parseHousekeepingTaskTypeSummary } from "./task-types-api";
import type {
  AmendHousekeepingTaskRequirementsInput,
  AssignHousekeepingTaskInput,
  CancelHousekeepingTaskInput,
  CompleteHousekeepingTaskInput,
  CreateHousekeepingTaskInput,
  HousekeepingMaterialUnitReference,
  HousekeepingTaskAllocation,
  HousekeepingPreviewBalance,
  HousekeepingRoomInspection,
  HousekeepingRoomMaterialTarget,
  HousekeepingTaskCompletionPreview,
  HousekeepingTaskDisposition,
  HousekeepingTaskDispositionType,
  HousekeepingTaskMaterialRequirement,
  HousekeepingTaskMaterialSummary,
  HousekeepingTaskStartPreview,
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
  StartHousekeepingTaskInput,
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

export function parseHousekeepingMaterialUnitReference(
  value: unknown,
): HousekeepingMaterialUnitReference {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.code !== "string" ||
    !isNullableString(value.symbol)
  )
    invalidResponse();
  return value as unknown as HousekeepingMaterialUnitReference;
}

export function parseHousekeepingTaskMaterialSummary(
  value: unknown,
): HousekeepingTaskMaterialSummary {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.sku !== "string" ||
    typeof value.name !== "string" ||
    !["CONSUMABLE", "REUSABLE"].includes(String(value.kind)) ||
    typeof value.isActive !== "boolean"
  )
    invalidResponse();
  return {
    ...(value as unknown as HousekeepingTaskMaterialSummary),
    unit: parseHousekeepingMaterialUnitReference(value.unit),
  };
}

function parseTaskMaterialRequirement(
  value: unknown,
): HousekeepingTaskMaterialRequirement {
  if (!isRecord(value) || typeof value.quantity !== "string") invalidResponse();
  return {
    material: parseHousekeepingTaskMaterialSummary(value.material),
    quantity: value.quantity,
  };
}

function parseRoomMaterialTarget(
  value: unknown,
): HousekeepingRoomMaterialTarget {
  if (
    !isRecord(value) ||
    typeof value.materialId !== "string" ||
    typeof value.quantity !== "string"
  )
    invalidResponse();
  return value as unknown as HousekeepingRoomMaterialTarget;
}

function parseRoomInspection(value: unknown): HousekeepingRoomInspection {
  if (
    !isRecord(value) ||
    typeof value.materialId !== "string" ||
    typeof value.usableQuantity !== "string" ||
    typeof value.missingQuantity !== "string" ||
    typeof value.damagedQuantity !== "string" ||
    !isNullableString(value.note) ||
    typeof value.createdByUserId !== "string" ||
    typeof value.createdAt !== "string"
  )
    invalidResponse();
  return value as unknown as HousekeepingRoomInspection;
}

export function parseHousekeepingTaskAllocation(
  value: unknown,
): HousekeepingTaskAllocation {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.quantity !== "string" ||
    !/^\d{1,11}(?:\.\d{1,3})?$/.test(value.quantity) ||
    !isRecord(value.location)
  )
    invalidResponse();
  return {
    id: value.id,
    material: parseHousekeepingTaskMaterialSummary(value.material),
    quantity: value.quantity,
    location: parseInventoryLocation(value.location),
  };
}

export function parseHousekeepingPreviewBalance(
  value: unknown,
): HousekeepingPreviewBalance {
  if (!isRecord(value)) invalidResponse();
  return {
    ...parseMaterialBalance(value),
    material: parseHousekeepingTaskMaterialSummary(value.material),
  };
}

function parseBlockers(
  value: unknown,
): Array<{ code: string; message: string }> {
  if (
    !Array.isArray(value) ||
    !value.every(
      (item) =>
        isRecord(item) &&
        typeof item.code === "string" &&
        typeof item.message === "string",
    )
  )
    invalidResponse();
  return value as Array<{ code: string; message: string }>;
}

function parseDisposition(value: unknown): HousekeepingTaskDisposition {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.sourceAllocationId !== "string" ||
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
    !Number.isInteger(value.version) ||
    (value.version as number) < 1 ||
    !sources.includes(value.source as HousekeepingTaskSource) ||
    !statuses.includes(value.status as HousekeepingTaskStatus) ||
    !priorities.includes(value.priority as HousekeepingTaskPriority) ||
    !Array.isArray(value.dispositions) ||
    !Array.isArray(value.materials) ||
    !Array.isArray(value.roomMaterialTargets) ||
    !Array.isArray(value.roomInspections) ||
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
    version: value.version as number,
    materials: value.materials.map(parseTaskMaterialRequirement),
    roomMaterialTargets: value.roomMaterialTargets.map(parseRoomMaterialTarget),
    roomInspections: value.roomInspections.map(parseRoomInspection),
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

function parseStartPreview(value: unknown): HousekeepingTaskStartPreview {
  if (
    !isRecord(value) ||
    typeof value.taskId !== "string" ||
    !Number.isInteger(value.version) ||
    (value.version as number) < 1 ||
    !statuses.includes(value.status as HousekeepingTaskStatus) ||
    typeof value.canStart !== "boolean" ||
    typeof value.requiresInspection !== "boolean" ||
    !Array.isArray(value.materials) ||
    !Array.isArray(value.roomTargets) ||
    !Array.isArray(value.roomBalances)
  )
    invalidResponse();

  const materials = value.materials.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.required !== "string" ||
      typeof item.available !== "string" ||
      typeof item.shortage !== "string" ||
      typeof item.issueQuantity !== "string"
    )
      invalidResponse();
    return {
      material: parseHousekeepingTaskMaterialSummary(item.material),
      required: item.required,
      available: item.available,
      shortage: item.shortage,
      issueQuantity: item.issueQuantity,
    };
  });
  const roomTargets = value.roomTargets.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.materialId !== "string" ||
      typeof item.targetQuantity !== "string" ||
      typeof item.currentRoomQuantity !== "string"
    )
      invalidResponse();
    return {
      materialId: item.materialId,
      targetQuantity: item.targetQuantity,
      currentRoomQuantity: item.currentRoomQuantity,
    };
  });

  return {
    taskId: value.taskId,
    version: value.version as number,
    status: value.status as HousekeepingTaskStatus,
    canStart: value.canStart as boolean,
    requiresInspection: value.requiresInspection as boolean,
    blockers: parseBlockers(value.blockers),
    materials,
    roomTargets,
    roomBalances: value.roomBalances.map(parseHousekeepingPreviewBalance),
  };
}

function parseCompletionPreview(
  value: unknown,
): HousekeepingTaskCompletionPreview {
  if (
    !isRecord(value) ||
    typeof value.taskId !== "string" ||
    !Number.isInteger(value.version) ||
    (value.version as number) < 1 ||
    !statuses.includes(value.status as HousekeepingTaskStatus) ||
    typeof value.canComplete !== "boolean" ||
    !Array.isArray(value.outstandingAllocations)
  )
    invalidResponse();
  return {
    taskId: value.taskId,
    version: value.version as number,
    status: value.status as HousekeepingTaskStatus,
    canComplete: value.canComplete as boolean,
    blockers: parseBlockers(value.blockers),
    outstandingAllocations: value.outstandingAllocations.map(
      parseHousekeepingTaskAllocation,
    ),
  };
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

export async function replaceHousekeepingTaskMaterials(
  id: string,
  input: { materials: Array<{ materialId: string; quantity: string }> },
): Promise<HousekeepingTask> {
  return parseHousekeepingTask(
    await apiRequest<unknown>(taskPath(id, "/materials"), {
      method: "PUT",
      body: JSON.stringify(input),
    }),
  );
}

export async function amendHousekeepingTaskRequirements(
  id: string,
  input: AmendHousekeepingTaskRequirementsInput,
): Promise<HousekeepingTask> {
  return parseHousekeepingTask(
    await apiRequest<unknown>(taskPath(id, "/requirements"), {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function previewStartHousekeepingTask(
  id: string,
): Promise<HousekeepingTaskStartPreview> {
  return parseStartPreview(
    await apiRequest<unknown>(taskPath(id, "/start-preview"), {
      method: "POST",
    }),
  );
}

export async function previewHousekeepingTaskCompletion(
  id: string,
): Promise<HousekeepingTaskCompletionPreview> {
  return parseCompletionPreview(
    await apiRequest<unknown>(taskPath(id, "/completion-preview"), {
      method: "POST",
    }),
  );
}

export async function startHousekeepingTask(
  id: string,
  input: StartHousekeepingTaskInput,
): Promise<HousekeepingTask> {
  return parseHousekeepingTask(
    await apiRequest<unknown>(taskPath(id, "/start"), {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function completeHousekeepingTask(
  id: string,
  input: CompleteHousekeepingTaskInput,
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
  input: CancelHousekeepingTaskInput,
): Promise<HousekeepingTask> {
  return parseHousekeepingTask(
    await apiRequest<unknown>(taskPath(id, "/cancel"), {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}
