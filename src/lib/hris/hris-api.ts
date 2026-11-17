import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  AttendanceCorrection,
  AttendanceHistoryEntry,
  AttendanceInput,
  AttendanceRecord,
  CatalogInput,
  DepartmentInput,
  DepartmentManager,
  HrisCatalogItem,
  HrisDepartment,
  HrisDuty,
  HrisLeave,
  HrisSummary,
  HrisPagination,
  HrisRoster,
  HrisShiftTemplate,
  HrisUserOption,
  HrisUserOptionList,
  CreateStaffProfileInput,
  StaffAccountLinkInput,
  StaffEmploymentInput,
  StaffHistoryEntry,
  StaffProfile,
  StaffProfileList,
  RosterEntry,
  SaveRosterInput,
  ShiftTemplateInput,
  UpdateStaffProfileInput,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected HRIS response.",
  });
}

function parseDepartment(value: unknown): HrisDepartment {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.active !== "boolean" ||
    typeof value.housekeepingEnabled !== "boolean"
  )
    invalidResponse();
  return value as unknown as HrisDepartment;
}

function parseCatalogItem(value: unknown): HrisCatalogItem {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string" ||
    typeof value.active !== "boolean"
  )
    invalidResponse();
  return value as unknown as HrisCatalogItem;
}

function parseShiftTemplate(value: unknown): HrisShiftTemplate {
  const item = parseCatalogItem(value);
  if (
    !isRecord(value) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value.startTime)) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(value.endTime)) ||
    typeof value.overnight !== "boolean"
  )
    invalidResponse();
  return {
    ...item,
    startTime: value.startTime as string,
    endTime: value.endTime as string,
    overnight: value.overnight as boolean,
  };
}

function parseManager(value: unknown): DepartmentManager {
  if (
    !isRecord(value) ||
    typeof value.departmentId !== "string" ||
    typeof value.userId !== "string"
  )
    invalidResponse();
  return value as unknown as DepartmentManager;
}

function parsePagination(value: unknown): HrisPagination {
  if (
    !isRecord(value) ||
    !["page", "limit", "total", "totalPages"].every(
      (key) => typeof value[key] === "number",
    )
  )
    invalidResponse();
  return value as unknown as HrisPagination;
}

function parseUserOption(value: unknown): HrisUserOption {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.firstName !== "string" ||
    typeof value.lastName !== "string" ||
    typeof value.email !== "string" ||
    typeof value.role !== "string" ||
    typeof value.status !== "string" ||
    !(typeof value.staffId === "string" || value.staffId === null)
  )
    invalidResponse();
  return value as unknown as HrisUserOption;
}

function isOptionalNullableString(
  value: unknown,
): value is string | null | undefined {
  return value === undefined || value === null || typeof value === "string";
}

function parseStaffProfile(value: unknown): StaffProfile {
  if (
    !isRecord(value) ||
    ![
      "id",
      "employeeNumber",
      "firstName",
      "lastName",
      "departmentId",
      "jobTitleId",
      "startDate",
      "createdAt",
      "updatedAt",
    ].every((key) => typeof value[key] === "string") ||
    !["REGULAR", "PROBATIONARY", "CONTRACT", "SEASONAL", "PART_TIME"].includes(
      String(value.employmentType),
    ) ||
    !["ACTIVE", "ENDED"].includes(String(value.status)) ||
    !(typeof value.endDate === "string" || value.endDate === null) ||
    !(typeof value.userId === "string" || value.userId === null) ||
    typeof value.version !== "number" ||
    !isOptionalNullableString(value.email) ||
    !isOptionalNullableString(value.phone) ||
    !isOptionalNullableString(value.emergencyContactName) ||
    !isOptionalNullableString(value.emergencyContactPhone)
  )
    invalidResponse();
  return value as unknown as StaffProfile;
}

function parseRosterEntry(value: unknown): RosterEntry {
  if (
    !isRecord(value) ||
    typeof value.staffId !== "string" ||
    typeof value.date !== "string"
  )
    invalidResponse();
  if (value.kind === "DAY_OFF")
    return { staffId: value.staffId, date: value.date, kind: "DAY_OFF" };
  if (
    value.kind !== "SHIFT" ||
    typeof value.startsAt !== "string" ||
    typeof value.endsAt !== "string" ||
    !(typeof value.templateId === "string" || value.templateId === undefined)
  )
    invalidResponse();
  return {
    staffId: value.staffId,
    date: value.date,
    kind: "SHIFT",
    startsAt: value.startsAt,
    endsAt: value.endsAt,
    ...(typeof value.templateId === "string"
      ? { templateId: value.templateId }
      : {}),
  };
}

function parseRoster(value: unknown): HrisRoster {
  if (
    !isRecord(value) ||
    !["id", "departmentId", "weekStart"].every(
      (key) => typeof value[key] === "string",
    ) ||
    typeof value.version !== "number" ||
    typeof value.publishedVersion !== "number" ||
    !Array.isArray(value.draft)
  )
    invalidResponse();
  return {
    id: value.id as string,
    departmentId: value.departmentId as string,
    weekStart: value.weekStart as string,
    version: value.version,
    publishedVersion: value.publishedVersion,
    draft: value.draft.map(parseRosterEntry),
  };
}

function parseAttendance(value: unknown): AttendanceRecord {
  if (
    !isRecord(value) ||
    !["id", "dutyId", "outcome"].every(
      (key) => typeof value[key] === "string",
    ) ||
    ![
      "version",
      "breakMinutes",
      "workedMinutes",
      "lateMinutes",
      "undertimeMinutes",
    ].every((key) => typeof value[key] === "number") ||
    !(typeof value.actualStart === "string" || value.actualStart === null) ||
    !(typeof value.actualEnd === "string" || value.actualEnd === null) ||
    !["PRESENT", "ABSENT", "EXCUSED"].includes(value.outcome as string)
  )
    invalidResponse();
  return value as unknown as AttendanceRecord;
}

function parseDuty(value: unknown): HrisDuty {
  if (
    !isRecord(value) ||
    !["id", "staffId", "rosterId", "date", "kind", "attendanceState"].every(
      (key) => typeof value[key] === "string",
    ) ||
    typeof value.released !== "boolean" ||
    !(typeof value.startsAt === "string" || value.startsAt === null) ||
    !(typeof value.endsAt === "string" || value.endsAt === null) ||
    !(value.attendance === null || isRecord(value.attendance))
  )
    invalidResponse();
  return {
    ...(value as unknown as Omit<HrisDuty, "attendance">),
    attendance:
      value.attendance === null ? null : parseAttendance(value.attendance),
  };
}

function parseCorrection(value: unknown): AttendanceCorrection {
  if (
    !isRecord(value) ||
    ![
      "id",
      "attendanceId",
      "requestedBy",
      "reason",
      "status",
      "createdAt",
    ].every((key) => typeof value[key] === "string") ||
    typeof value.baseVersion !== "number" ||
    !(typeof value.reviewedBy === "string" || value.reviewedBy === null) ||
    !(typeof value.reviewReason === "string" || value.reviewReason === null) ||
    !isRecord(value.proposal) ||
    !["PRESENT", "ABSENT", "EXCUSED"].includes(
      String(value.proposal.outcome),
    ) ||
    !Number.isInteger(value.proposal.breakMinutes) ||
    (value.proposal.breakMinutes as number) < 0 ||
    ![value.proposal.actualStart, value.proposal.actualEnd].every(
      (time) =>
        time === null ||
        (typeof time === "string" && Number.isFinite(Date.parse(time))),
    )
  )
    invalidResponse();
  return value as unknown as AttendanceCorrection;
}
function parseAttendanceHistoryEntry(value: unknown): AttendanceHistoryEntry {
  if (
    !isRecord(value) ||
    !Number.isInteger(value.version) ||
    (value.version as number) < 1 ||
    typeof value.actorId !== "string" ||
    !(typeof value.reason === "string" || value.reason === null) ||
    typeof value.createdAt !== "string" ||
    !Number.isFinite(Date.parse(value.createdAt)) ||
    !isRecord(value.snapshot)
  )
    invalidResponse();
  return value as unknown as AttendanceHistoryEntry;
}
function parseStaffHistoryEntry(value: unknown): StaffHistoryEntry {
  if (
    !isRecord(value) ||
    !Number.isInteger(value.version) ||
    (value.version as number) < 1 ||
    typeof value.actorId !== "string" ||
    !isRecord(value.actor) ||
    typeof value.actor.id !== "string" ||
    typeof value.actor.firstName !== "string" ||
    typeof value.actor.lastName !== "string" ||
    typeof value.actor.email !== "string" ||
    !(typeof value.reason === "string" || value.reason === null) ||
    typeof value.createdAt !== "string" ||
    !Number.isFinite(Date.parse(value.createdAt)) ||
    !isRecord(value.snapshot)
  )
    invalidResponse();
  return value as unknown as StaffHistoryEntry;
}
function parseLeave(value: unknown): HrisLeave {
  if (
    !isRecord(value) ||
    ![
      "id",
      "staffId",
      "from",
      "to",
      "reason",
      "requestedBy",
      "status",
      "createdAt",
    ].every((key) => typeof value[key] === "string") ||
    !(typeof value.reviewedBy === "string" || value.reviewedBy === null) ||
    !(typeof value.reviewReason === "string" || value.reviewReason === null)
  )
    invalidResponse();
  if (
    !(value.reason as string).trim() ||
    ![value.from, value.to].every(
      (date) =>
        typeof date === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(date) &&
        Number.isFinite(Date.parse(date)) &&
        new Date(date).toISOString().slice(0, 10) === date,
    ) ||
    (value.to as string) < (value.from as string) ||
    !Number.isFinite(Date.parse(value.createdAt as string))
  )
    invalidResponse();
  return {
    id: value.id as string,
    staffId: value.staffId as string,
    from: value.from as string,
    to: value.to as string,
    reason: value.reason as string,
    requestedBy: value.requestedBy as string,
    status: value.status as string,
    reviewedBy: value.reviewedBy as string | null,
    reviewReason: value.reviewReason as string | null,
    createdAt: value.createdAt as string,
  };
}
function parseSummary(value: unknown): HrisSummary {
  if (
    !isRecord(value) ||
    ![
      "scheduled",
      "pending",
      "incomplete",
      "present",
      "absent",
      "excused",
      "dayOffs",
      "leaveDays",
      "workedMinutes",
      "lateMinutes",
      "undertimeMinutes",
    ].every((key) => typeof value[key] === "number")
  )
    invalidResponse();
  return value as unknown as HrisSummary;
}

async function listCatalog(path: string): Promise<HrisCatalogItem[]> {
  const value = await apiRequest<unknown>(path);
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseCatalogItem);
}

async function createCatalog(
  path: string,
  input: CatalogInput,
): Promise<HrisCatalogItem> {
  return parseCatalogItem(
    await apiRequest<unknown>(path, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

async function updateCatalog(
  path: string,
  input: CatalogInput,
): Promise<HrisCatalogItem> {
  return parseCatalogItem(
    await apiRequest<unknown>(path, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function listDepartments(): Promise<HrisDepartment[]> {
  const value = await apiRequest<unknown>("/hris/departments");
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseDepartment);
}

export async function createDepartment(
  input: DepartmentInput,
): Promise<HrisDepartment> {
  return parseDepartment(
    await apiRequest<unknown>("/hris/departments", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateDepartment(
  id: string,
  input: DepartmentInput,
): Promise<HrisDepartment> {
  return parseDepartment(
    await apiRequest<unknown>(`/hris/departments/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export const listJobTitles = () => listCatalog("/hris/job-titles");
export const createJobTitle = (input: CatalogInput) =>
  createCatalog("/hris/job-titles", input);
export const updateJobTitle = (id: string, input: CatalogInput) =>
  updateCatalog(`/hris/job-titles/${encodeURIComponent(id)}`, input);

export const listLeaveTypes = () => listCatalog("/hris/leave-types");
export const createLeaveType = (input: CatalogInput) =>
  createCatalog("/hris/leave-types", input);
export const updateLeaveType = (id: string, input: CatalogInput) =>
  updateCatalog(`/hris/leave-types/${encodeURIComponent(id)}`, input);

export async function listShiftTemplates(): Promise<HrisShiftTemplate[]> {
  const value = await apiRequest<unknown>("/hris/shift-templates");
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseShiftTemplate);
}

export async function createShiftTemplate(
  input: ShiftTemplateInput,
): Promise<HrisShiftTemplate> {
  return parseShiftTemplate(
    await apiRequest<unknown>("/hris/shift-templates", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateShiftTemplate(
  id: string,
  input: ShiftTemplateInput,
): Promise<HrisShiftTemplate> {
  return parseShiftTemplate(
    await apiRequest<unknown>(
      `/hris/shift-templates/${encodeURIComponent(id)}`,
      { method: "PATCH", body: JSON.stringify(input) },
    ),
  );
}

export async function listDepartmentManagers(
  departmentId: string,
): Promise<DepartmentManager[]> {
  const value = await apiRequest<unknown>(
    `/hris/departments/${encodeURIComponent(departmentId)}/managers`,
  );
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseManager);
}

export async function updateDepartmentManager(
  departmentId: string,
  userId: string,
  assigned: boolean,
): Promise<DepartmentManager[]> {
  const value = await apiRequest<unknown>(
    `/hris/departments/${encodeURIComponent(departmentId)}/managers`,
    { method: "PATCH", body: JSON.stringify({ userId, assigned }) },
  );
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseManager);
}

export async function listHrisUserOptions(
  query: { page?: number; limit?: number; search?: string } = {},
): Promise<HrisUserOptionList> {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.search?.trim()) params.set("search", query.search.trim());
  const suffix = params.size ? `?${params.toString()}` : "";
  const value = await apiRequest<unknown>(`/hris/user-options${suffix}`);
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return {
    data: value.data.map(parseUserOption),
    pagination: parsePagination(value.pagination),
  };
}

export async function listStaffProfiles(
  query: {
    page?: number;
    limit?: number;
    search?: string;
    departmentId?: string;
    status?: "ACTIVE" | "ENDED";
  } = {},
): Promise<StaffProfileList> {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.departmentId) params.set("departmentId", query.departmentId);
  if (query.status) params.set("status", query.status);
  const value = await apiRequest<unknown>(
    `/staff${params.size ? `?${params.toString()}` : ""}`,
  );
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return {
    data: value.data.map(parseStaffProfile),
    pagination: parsePagination(value.pagination),
  };
}

export async function getStaffProfile(id: string): Promise<StaffProfile> {
  return parseStaffProfile(
    await apiRequest<unknown>(`/staff/${encodeURIComponent(id)}`),
  );
}

export async function listStaffHistory(
  id: string,
): Promise<StaffHistoryEntry[]> {
  const value = await apiRequest<unknown>(
    `/staff/${encodeURIComponent(id)}/history`,
  );
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseStaffHistoryEntry);
}

export async function createStaffProfile(
  input: CreateStaffProfileInput,
): Promise<StaffProfile> {
  return parseStaffProfile(
    await apiRequest<unknown>("/staff", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateStaffProfile(
  id: string,
  input: UpdateStaffProfileInput,
): Promise<StaffProfile> {
  return parseStaffProfile(
    await apiRequest<unknown>(`/staff/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateStaffEmployment(
  id: string,
  input: StaffEmploymentInput,
): Promise<StaffProfile> {
  return parseStaffProfile(
    await apiRequest<unknown>(`/staff/${encodeURIComponent(id)}/employment`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateStaffAccountLink(
  id: string,
  input: StaffAccountLinkInput,
): Promise<StaffProfile> {
  return parseStaffProfile(
    await apiRequest<unknown>(`/staff/${encodeURIComponent(id)}/user`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function listRosters(query: {
  from: string;
  to: string;
  departmentId?: string;
  staffId?: string;
}): Promise<HrisRoster[]> {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  if (query.departmentId) params.set("departmentId", query.departmentId);
  if (query.staffId) params.set("staffId", query.staffId);
  const value = await apiRequest<unknown>(`/hris/rosters?${params.toString()}`);
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseRoster);
}

export async function getRoster(id: string): Promise<HrisRoster> {
  return parseRoster(
    await apiRequest<unknown>(`/hris/rosters/${encodeURIComponent(id)}`),
  );
}

export async function saveRoster(input: SaveRosterInput): Promise<HrisRoster> {
  return parseRoster(
    await apiRequest<unknown>("/hris/rosters", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function publishRoster(
  id: string,
  input: { version: number; correctionReason?: string },
): Promise<HrisRoster> {
  return parseRoster(
    await apiRequest<unknown>(
      `/hris/rosters/${encodeURIComponent(id)}/publish`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}

export async function listDuties(query: {
  from: string;
  to: string;
  staffId?: string;
  departmentId?: string;
}): Promise<HrisDuty[]> {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  if (query.staffId) params.set("staffId", query.staffId);
  if (query.departmentId) params.set("departmentId", query.departmentId);
  const value = await apiRequest<unknown>(`/hris/duties?${params.toString()}`);
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseDuty);
}

export async function recordAttendance(
  dutyId: string,
  input: AttendanceInput,
): Promise<AttendanceRecord> {
  return parseAttendance(
    await apiRequest<unknown>(
      `/hris/duties/${encodeURIComponent(dutyId)}/attendance`,
      { method: "POST", body: JSON.stringify(attendancePayload(input)) },
    ),
  );
}
export async function createAttendanceCorrection(
  attendanceId: string,
  input: {
    version: number;
    proposal: AttendanceInput;
    reason: string;
  },
  scope: "admin" | "me" = "admin",
): Promise<AttendanceCorrection> {
  return parseCorrection(
    await apiRequest<unknown>(
      `/hris/${scope === "me" ? "me/" : ""}attendance/${encodeURIComponent(attendanceId)}/corrections`,
      {
        method: "POST",
        body: JSON.stringify({
          version: input.version,
          proposal: attendancePayload(input.proposal),
          reason: input.reason,
        }),
      },
    ),
  );
}
export async function listAttendanceHistory(
  attendanceId: string,
): Promise<AttendanceHistoryEntry[]> {
  const value = await apiRequest<unknown>(
    `/hris/attendance/${encodeURIComponent(attendanceId)}/history`,
  );
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseAttendanceHistoryEntry);
}
export async function listAttendanceCorrections(query: {
  from: string;
  to: string;
  staffId?: string;
  departmentId?: string;
}): Promise<AttendanceCorrection[]> {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  if (query.staffId) params.set("staffId", query.staffId);
  if (query.departmentId) params.set("departmentId", query.departmentId);
  const value = await apiRequest<unknown>(
    `/hris/corrections?${params.toString()}`,
  );
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseCorrection);
}
export async function listMyAttendanceCorrections(query: {
  from: string;
  to: string;
}): Promise<AttendanceCorrection[]> {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  const value = await apiRequest<unknown>(
    `/hris/me/corrections?${params.toString()}`,
  );
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseCorrection);
}
export async function reviewAttendanceCorrection(
  id: string,
  input: { decision: "APPROVED" | "REJECTED"; reason?: string },
): Promise<AttendanceCorrection> {
  return parseCorrection(
    await apiRequest<unknown>(
      `/hris/corrections/${encodeURIComponent(id)}/review`,
      { method: "POST", body: JSON.stringify(input) },
    ),
  );
}

export async function listLeaves(query: {
  from: string;
  to: string;
  staffId?: string;
  departmentId?: string;
}): Promise<HrisLeave[]> {
  const p = new URLSearchParams({ from: query.from, to: query.to });
  if (query.staffId) p.set("staffId", query.staffId);
  if (query.departmentId) p.set("departmentId", query.departmentId);
  const value = await apiRequest<unknown>(`/hris/leaves?${p}`);
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseLeave);
}
export async function createLeave(input: {
  staffId?: string;
  from: string;
  to: string;
  reason: string;
}): Promise<HrisLeave> {
  return parseLeave(
    await apiRequest<unknown>("/hris/leaves", {
      method: "POST",
      body: JSON.stringify({
        staffId: input.staffId,
        from: input.from,
        to: input.to,
        reason: input.reason,
      }),
    }),
  );
}
export async function reviewLeave(
  id: string,
  input:
    | { decision: "APPROVED"; reason?: string }
    | { decision: "REJECTED"; reason: string },
): Promise<HrisLeave> {
  return parseLeave(
    await apiRequest<unknown>(`/hris/leaves/${encodeURIComponent(id)}/review`, {
      method: "POST",
      body: JSON.stringify({ decision: input.decision, reason: input.reason }),
    }),
  );
}
export async function cancelLeave(
  id: string,
  input: { reason: string },
): Promise<HrisLeave> {
  return parseLeave(
    await apiRequest<unknown>(`/hris/leaves/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}
export async function getMyProfile(): Promise<StaffProfile> {
  return parseStaffProfile(await apiRequest<unknown>("/hris/me/profile"));
}
export async function getMySummary(query: {
  from: string;
  to: string;
}): Promise<HrisSummary> {
  const p = new URLSearchParams(query);
  return parseSummary(await apiRequest<unknown>(`/hris/me/summary?${p}`));
}
export async function getStaffSummary(query: {
  staffId: string;
  from: string;
  to: string;
}): Promise<HrisSummary> {
  const p = new URLSearchParams({
    from: query.from,
    to: query.to,
    staffId: query.staffId,
  });
  return parseSummary(await apiRequest<unknown>(`/hris/summary?${p}`));
}
export async function listMyDuties(query: {
  from: string;
  to: string;
}): Promise<HrisDuty[]> {
  const p = new URLSearchParams(query);
  const value = await apiRequest<unknown>(`/hris/me/duties?${p}`);
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseDuty);
}

function attendancePayload(input: AttendanceInput): AttendanceInput {
  return {
    outcome: input.outcome,
    actualStart: input.actualStart,
    actualEnd: input.actualEnd,
    breakMinutes: input.breakMinutes,
  };
}

export async function listMyLeaves(query: {
  from: string;
  to: string;
}): Promise<HrisLeave[]> {
  const params = new URLSearchParams({ from: query.from, to: query.to });
  const value = await apiRequest<unknown>(`/hris/me/leaves?${params}`);
  if (!Array.isArray(value)) invalidResponse();
  return value.map(parseLeave);
}

export async function createMyLeave(input: {
  from: string;
  to: string;
  reason: string;
}): Promise<HrisLeave> {
  return parseLeave(
    await apiRequest<unknown>("/hris/me/leaves", {
      method: "POST",
      body: JSON.stringify({
        from: input.from,
        to: input.to,
        reason: input.reason,
      }),
    }),
  );
}

export async function withdrawMyLeave(
  id: string,
  input?: { reason?: string },
): Promise<HrisLeave> {
  return parseLeave(
    await apiRequest<unknown>(
      `/hris/me/leaves/${encodeURIComponent(id)}/withdraw`,
      {
        method: "POST",
        body: JSON.stringify({ reason: input?.reason }),
      },
    ),
  );
}
