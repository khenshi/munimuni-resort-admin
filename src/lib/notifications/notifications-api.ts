import { ApiRequestError, apiRequest } from "@/lib/api";
import {
  notificationResourceTypes,
  notificationTypes,
  type NotificationItem,
  type NotificationList,
  type NotificationListQuery,
  type NotificationResourceType,
  type NotificationType,
  type NotificationUnreadCount,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected notification response.",
  });
}

function isNotificationType(value: unknown): value is NotificationType {
  return (
    typeof value === "string" &&
    notificationTypes.includes(value as NotificationType)
  );
}

function isResourceType(value: unknown): value is NotificationResourceType {
  return (
    typeof value === "string" &&
    notificationResourceTypes.includes(value as NotificationResourceType)
  );
}

function isDateString(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

function parseItem(value: unknown): NotificationItem {
  if (!isRecord(value)) invalidResponse();
  const valid =
    typeof value.id === "string" &&
    isNotificationType(value.type) &&
    typeof value.title === "string" &&
    typeof value.message === "string" &&
    isResourceType(value.resourceType) &&
    typeof value.resourceId === "string" &&
    isDateString(value.createdAt) &&
    (value.readAt === null || isDateString(value.readAt));
  if (!valid) invalidResponse();
  return {
    id: value.id as string,
    type: value.type as NotificationType,
    title: value.title as string,
    message: value.message as string,
    resourceType: value.resourceType as NotificationResourceType,
    resourceId: value.resourceId as string,
    createdAt: value.createdAt as string,
    readAt: value.readAt as string | null,
  };
}

function parseList(value: unknown): NotificationList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  if (!isRecord(value.pagination)) invalidResponse();
  const pagination = value.pagination;
  const validPagination = ["page", "limit", "total", "totalPages"].every(
    (key) =>
      typeof pagination[key] === "number" &&
      Number.isInteger(pagination[key]) &&
      pagination[key] >= 0,
  );
  if (!validPagination) invalidResponse();
  return {
    data: value.data.map(parseItem),
    pagination: pagination as NotificationList["pagination"],
  };
}

function parseUnreadCount(value: unknown): NotificationUnreadCount {
  if (
    !isRecord(value) ||
    typeof value.unreadCount !== "number" ||
    !Number.isInteger(value.unreadCount) ||
    value.unreadCount < 0
  ) {
    invalidResponse();
  }
  return { unreadCount: value.unreadCount as number };
}

function queryString(query: NotificationListQuery): string {
  const params = new URLSearchParams();
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.unreadOnly !== undefined) {
    params.set("unreadOnly", String(query.unreadOnly));
  }
  return params.size > 0 ? `?${params.toString()}` : "";
}

export async function listNotifications(
  query: NotificationListQuery = {},
): Promise<NotificationList> {
  return parseList(
    await apiRequest<unknown>(`/notifications${queryString(query)}`),
  );
}

export async function getNotificationUnreadCount(): Promise<NotificationUnreadCount> {
  return parseUnreadCount(
    await apiRequest<unknown>("/notifications/unread-count"),
  );
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiRequest<unknown>(`/notifications/${encodeURIComponent(id)}/read`, {
    method: "PATCH",
  });
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiRequest<unknown>("/notifications/read-all", { method: "PATCH" });
}
