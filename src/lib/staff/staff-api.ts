import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  CreateStaffInput,
  EditableRoleKey,
  Pagination,
  PermissionOption,
  RoleOption,
  StaffListQuery,
  StaffRole,
  StaffStatus,
  StaffUser,
  StaffUserList,
  UpdateStaffInput,
} from "./types";

const roles: StaffRole[] = [
  "SUPERADMIN",
  "ADMIN",
  "MANAGER",
  "FRONT_DESK",
  "HOUSEKEEPING",
  "HR",
  "FINANCE",
  "STAFF",
];
const statuses: StaffStatus[] = ["ACTIVE", "SUSPENDED"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected staff-account response.",
  });
}

function isRole(value: unknown): value is StaffRole {
  return typeof value === "string" && roles.includes(value as StaffRole);
}

function isStatus(value: unknown): value is StaffStatus {
  return typeof value === "string" && statuses.includes(value as StaffStatus);
}

function parseStaffUser(value: unknown): StaffUser {
  if (!isRecord(value)) invalidResponse();

  const valid =
    typeof value.id === "string" &&
    typeof value.email === "string" &&
    typeof value.firstName === "string" &&
    typeof value.lastName === "string" &&
    isStatus(value.status) &&
    typeof value.mustChangePassword === "boolean" &&
    isRole(value.role) &&
    (typeof value.lastLoginAt === "string" || value.lastLoginAt === null) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string";

  if (!valid) invalidResponse();
  return value as unknown as StaffUser;
}

function parsePagination(value: unknown): Pagination {
  if (!isRecord(value)) invalidResponse();
  const valid = ["page", "limit", "total", "totalPages"].every(
    (key) => typeof value[key] === "number",
  );
  if (!valid) invalidResponse();
  return value as unknown as Pagination;
}

function parseStaffList(value: unknown): StaffUserList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return {
    data: value.data.map(parseStaffUser),
    pagination: parsePagination(value.pagination),
  };
}

function parseRoles(value: unknown): RoleOption[] {
  if (!Array.isArray(value)) invalidResponse();
  return value.map((item) => {
    if (!isRecord(item)) invalidResponse();
    const valid =
      isRole(item.key) &&
      typeof item.name === "string" &&
      (typeof item.description === "string" || item.description === null) &&
      Array.isArray(item.permissions) &&
      item.permissions.every((permission) => typeof permission === "string");
    if (!valid) invalidResponse();
    return item as unknown as RoleOption;
  });
}

function parsePermissions(value: unknown): PermissionOption[] {
  if (!Array.isArray(value)) invalidResponse();
  return value.map((item) => {
    if (
      !isRecord(item) ||
      typeof item.key !== "string" ||
      typeof item.description !== "string"
    )
      invalidResponse();
    return item as unknown as PermissionOption;
  });
}

export async function listStaff(query: StaffListQuery): Promise<StaffUserList> {
  const params = new URLSearchParams();
  if (query.page) params.set("page", String(query.page));
  if (query.limit) params.set("limit", String(query.limit));
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status) params.set("status", query.status);
  if (query.role) params.set("role", query.role);
  const suffix = params.size > 0 ? `?${params.toString()}` : "";
  return parseStaffList(await apiRequest<unknown>(`/users${suffix}`));
}

export async function getStaff(id: string): Promise<StaffUser> {
  return parseStaffUser(
    await apiRequest<unknown>(`/users/${encodeURIComponent(id)}`),
  );
}

export async function listRoles(): Promise<RoleOption[]> {
  return parseRoles(await apiRequest<unknown>("/roles"));
}

export async function listPermissions(): Promise<PermissionOption[]> {
  return parsePermissions(await apiRequest<unknown>("/permissions"));
}

export async function updateRolePermissions(
  roleKey: EditableRoleKey,
  permissionKeys: string[],
): Promise<RoleOption> {
  return parseRoles([
    await apiRequest<unknown>(
      `/roles/${encodeURIComponent(roleKey)}/permissions`,
      { method: "PUT", body: JSON.stringify({ permissions: permissionKeys }) },
    ),
  ])[0];
}

export async function createStaff(input: CreateStaffInput): Promise<StaffUser> {
  return parseStaffUser(
    await apiRequest<unknown>("/users", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateStaff(
  id: string,
  input: UpdateStaffInput,
): Promise<StaffUser> {
  return parseStaffUser(
    await apiRequest<unknown>(`/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

export async function updateStaffStatus(
  id: string,
  status: StaffStatus,
): Promise<StaffUser> {
  return parseStaffUser(
    await apiRequest<unknown>(`/users/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  );
}

export async function deleteStaff(id: string): Promise<void> {
  await apiRequest<unknown>(`/users/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function resetStaffPassword(
  id: string,
  temporaryPassword: string,
): Promise<void> {
  await apiRequest<unknown>(`/users/${encodeURIComponent(id)}/reset-password`, {
    method: "POST",
    body: JSON.stringify({ temporaryPassword }),
  });
}
