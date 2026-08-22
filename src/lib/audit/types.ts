export const auditActions = [
  "AUTH_LOGIN_SUCCEEDED",
  "AUTH_LOGIN_FAILED",
  "AUTH_LOGOUT",
  "AUTH_LOGOUT_ALL",
  "AUTH_PASSWORD_CHANGED",
  "USER_CREATED",
  "USER_UPDATED",
  "USER_STATUS_CHANGED",
  "USER_PASSWORD_RESET",
] as const;

export type AuditAction = (typeof auditActions)[number];
export type AuditTargetType = "AUTH_SESSION" | "USER";

export interface AuditActor {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface AuditLogEntry {
  id: string;
  actor: AuditActor | null;
  action: AuditAction;
  targetType: AuditTargetType;
  targetId: string | null;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface AuditLogList {
  data: AuditLogEntry[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface AuditLogQuery {
  page?: number;
  limit?: number;
  actorId?: string;
  action?: AuditAction;
  targetType?: AuditTargetType;
  targetId?: string;
  from?: string;
  to?: string;
}
