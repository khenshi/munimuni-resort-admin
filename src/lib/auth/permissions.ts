import type { CurrentUser } from "./types";

export const permissions = {
  usersRead: "users:read",
  usersCreate: "users:create",
  usersUpdate: "users:update",
  usersSuspend: "users:suspend",
  usersResetPassword: "users:reset-password",
  rolesRead: "roles:read",
  auditRead: "audit:read",
  accommodationsRead: "accommodations:read",
  accommodationsCreate: "accommodations:create",
  accommodationsUpdate: "accommodations:update",
  packagesRead: "packages:read",
  packagesCreate: "packages:create",
  packagesUpdate: "packages:update",
  equipmentRead: "equipment:read",
  equipmentCreate: "equipment:create",
  equipmentUpdate: "equipment:update",
} as const;

export type Permission = (typeof permissions)[keyof typeof permissions];

export function hasPermission(
  user: CurrentUser | null,
  permission: Permission,
): boolean {
  return Boolean(user?.permissions.includes(permission));
}

export function canAccess(
  user: CurrentUser | null,
  permission: Permission,
  requiredRole?: string,
): boolean {
  return (
    hasPermission(user, permission) &&
    (requiredRole === undefined || user?.role === requiredRole)
  );
}
