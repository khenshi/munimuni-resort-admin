import { ApiRequestError, apiRequest } from "@/lib/api";
import {
  auditActions,
  auditTargetTypes,
  type AuditAction,
  type AuditActor,
  type AuditLogEntry,
  type AuditLogList,
  type AuditLogQuery,
  type AuditTargetType,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected audit-log response.",
  });
}

function isAction(value: unknown): value is AuditAction {
  return (
    typeof value === "string" && auditActions.includes(value as AuditAction)
  );
}

function isTargetType(value: unknown): value is AuditTargetType {
  return (
    typeof value === "string" &&
    auditTargetTypes.includes(value as AuditTargetType)
  );
}

function parseActor(value: unknown): AuditActor | null {
  if (value === null) return null;
  if (!isRecord(value)) invalidResponse();
  const valid =
    typeof value.id === "string" &&
    typeof value.email === "string" &&
    typeof value.firstName === "string" &&
    typeof value.lastName === "string";
  if (!valid) invalidResponse();
  return value as unknown as AuditActor;
}

function parseEntry(value: unknown): AuditLogEntry {
  if (!isRecord(value)) invalidResponse();
  const valid =
    typeof value.id === "string" &&
    isAction(value.action) &&
    isTargetType(value.targetType) &&
    (typeof value.targetId === "string" || value.targetId === null) &&
    (typeof value.targetLabel === "string" ||
      value.targetLabel === null ||
      value.targetLabel === undefined) &&
    (isRecord(value.details) || value.details === null) &&
    (isRecord(value.detailLabels) || value.detailLabels === undefined) &&
    (typeof value.ipAddress === "string" || value.ipAddress === null) &&
    (typeof value.userAgent === "string" || value.userAgent === null) &&
    typeof value.createdAt === "string";
  if (!valid) invalidResponse();

  return {
    id: value.id as string,
    actor: parseActor(value.actor),
    action: value.action as AuditAction,
    targetType: value.targetType as AuditTargetType,
    targetId: value.targetId as string | null,
    targetLabel:
      value.targetLabel === undefined
        ? null
        : (value.targetLabel as string | null),
    details: value.details as Record<string, unknown> | null,
    detailLabels: isRecord(value.detailLabels)
      ? (Object.fromEntries(
          Object.entries(value.detailLabels).filter(
            ([, label]) => typeof label === "string",
          ),
        ) as Record<string, string>)
      : {},
    ipAddress: value.ipAddress as string | null,
    userAgent: value.userAgent as string | null,
    createdAt: value.createdAt as string,
  };
}

function parseList(value: unknown): AuditLogList {
  if (
    !isRecord(value) ||
    !Array.isArray(value.data) ||
    !isRecord(value.pagination)
  ) {
    invalidResponse();
  }
  const pagination = value.pagination;
  const validPagination = ["page", "limit", "total", "totalPages"].every(
    (key) => typeof pagination[key] === "number",
  );
  if (!validPagination) invalidResponse();

  return {
    data: value.data.map(parseEntry),
    pagination: pagination as AuditLogList["pagination"],
  };
}

export async function listAuditLogs(
  query: AuditLogQuery,
): Promise<AuditLogList> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const suffix = params.size > 0 ? `?${params.toString()}` : "";
  return parseList(await apiRequest<unknown>(`/audit-logs${suffix}`));
}
