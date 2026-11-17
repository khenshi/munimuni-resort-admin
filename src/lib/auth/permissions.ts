import type { CurrentUser } from "./types";

export const permissions = {
  usersRead: "users:read",
  usersCreate: "users:create",
  usersUpdate: "users:update",
  usersSuspend: "users:suspend",
  usersResetPassword: "users:reset-password",
  rolesRead: "roles:read",
  rolesUpdate: "roles:update",
  permissionsRead: "permissions:read",
  auditRead: "audit:read",
  accommodationsRead: "accommodations:read",
  accommodationsCreate: "accommodations:create",
  accommodationsUpdate: "accommodations:update",
  vouchersRead: "vouchers:read",
  vouchersCreate: "vouchers:create",
  vouchersUpdate: "vouchers:update",
  packagesRead: "packages:read",
  packagesCreate: "packages:create",
  packagesUpdate: "packages:update",
  bookingExtrasRead: "booking-extras:read",
  bookingExtrasCreate: "booking-extras:create",
  bookingExtrasUpdate: "booking-extras:update",
  housekeepingRead: "housekeeping:read",
  housekeepingCreate: "housekeeping:create",
  housekeepingUpdate: "housekeeping:update",
  housekeepingAssign: "housekeeping:assign",
  housekeepingCancel: "housekeeping:cancel",
  housekeepingConfigure: "housekeeping:configure",
  housekeepingInventoryRead: "housekeeping-inventory:read",
  housekeepingInventoryManage: "housekeeping-inventory:manage",
  housekeepingInventoryStockIn: "housekeeping-inventory:stock-in",
  housekeepingInventoryIssue: "housekeeping-inventory:issue",
  housekeepingInventoryReturn: "housekeeping-inventory:return",
  housekeepingInventoryAdjust: "housekeeping-inventory:adjust",
  equipmentRead: "equipment:read",
  equipmentCreate: "equipment:create",
  equipmentUpdate: "equipment:update",
  rentalsRead: "rentals:read",
  rentalsIssue: "rentals:issue",
  rentalsReturn: "rentals:return",
  rentalsCharges: "rentals:charges",
  rentalsPayments: "rentals:payments",
  rentalsVoidPayment: "rentals:void-payment",
  reservationsRead: "reservations:read",
  reservationsCreate: "reservations:create",
  reservationsUpdate: "reservations:update",
  reservationsAssign: "reservations:assign",
  reservationsCheckIn: "reservations:check-in",
  reservationsCheckOut: "reservations:check-out",
  reservationsReviewRequests: "reservations:review_requests",
  reservationsAmend: "reservations:amend",
  reservationsCancel: "reservations:cancel",
  reservationsBlockDates: "reservations:block-dates",
  guestsRead: "guests:read",
  guestsUpdate: "guests:update",
  paymentsRead: "payments:read",
  paymentsCreate: "payments:create",
  paymentsRefund: "payments:refund",
  paymentsVoid: "payments:void",
  paymentsReview: "payments:review",
  bookingFeesWaive: "booking-fees:waive",
  revenueRead: "revenue:read",
  settingsRead: "settings:read",
  settingsUpdate: "settings:update",
  staffRead: "staff:read",
  staffManage: "staff:manage",
  hrisRead: "hris:read",
  hrisSchedule: "hris:schedule",
  hrisAttendance: "hris:attendance",
  hrisLeave: "hris:leave",
  hrisApprove: "hris:approve",
} as const;

export type Permission = (typeof permissions)[keyof typeof permissions];

export function hasPermission(
  user: CurrentUser | null,
  permission: Permission,
): boolean {
  return Boolean(user?.permissions.includes(permission));
}

export function hasAnyPermission(
  user: CurrentUser | null,
  requiredPermissions: readonly Permission[],
): boolean {
  return requiredPermissions.some((permission) =>
    hasPermission(user, permission),
  );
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
