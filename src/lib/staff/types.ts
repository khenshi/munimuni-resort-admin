export type StaffRole =
  | "SUPERADMIN"
  | "ADMIN"
  | "MANAGER"
  | "FRONT_DESK"
  | "HOUSEKEEPING"
  | "HR"
  | "FINANCE"
  | "STAFF";
export type StaffStatus = "ACTIVE" | "SUSPENDED";

export interface StaffUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  status: StaffStatus;
  mustChangePassword: boolean;
  role: StaffRole;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface StaffUserList {
  data: StaffUser[];
  pagination: Pagination;
}

export interface RoleOption {
  key: StaffRole;
  name: string;
  description: string | null;
  permissions: string[];
}

export interface PermissionOption {
  key: string;
  description: string;
}

export type EditableRoleKey = Exclude<StaffRole, "SUPERADMIN">;

export interface StaffListQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: StaffStatus;
  role?: StaffRole;
}

export interface CreateStaffInput {
  email: string;
  firstName: string;
  lastName: string;
  role: StaffRole;
  temporaryPassword: string;
}

export interface UpdateStaffInput {
  email?: string;
  firstName?: string;
  lastName?: string;
  role?: StaffRole;
}
