import { ApiRequestError, apiRequest } from "@/lib/api";
import type {
  BookingDateBlock,
  BookingDateBlockConflict,
  BookingDateBlockList,
  BookingDateBlockStatus,
  CreateBookingDateBlockInput,
  ListBookingDateBlocksQuery,
} from "./types";

function isConflict(value: unknown): value is BookingDateBlockConflict {
  if (!isRecord(value)) return false;
  return (
    (value.kind === "RESERVATION" ||
      value.kind === "CHECKOUT_HOLD" ||
      value.kind === "BOOKING_CHANGE_HOLD") &&
    typeof value.reference === "string" &&
    typeof value.status === "string" &&
    typeof value.packageName === "string" &&
    (value.packageType === "DAY_TOUR" || value.packageType === "OVERNIGHT") &&
    typeof value.startDate === "string" &&
    typeof value.endDate === "string" &&
    typeof value.guestCount === "number" &&
    (typeof value.contactName === "string" || value.contactName === null) &&
    (typeof value.contactEmail === "string" || value.contactEmail === null) &&
    (typeof value.expiresAt === "string" || value.expiresAt === null)
  );
}

export function getBookingDateBlockConflicts(
  error: unknown,
): BookingDateBlockConflict[] {
  if (!(error instanceof ApiRequestError)) return [];
  if (error.body?.code !== "BOOKING_DATE_BLOCK_BOOKING_CONFLICT") return [];
  if (!Array.isArray(error.body.conflicts)) return [];
  return error.body.conflicts.filter(isConflict);
}

const statuses: BookingDateBlockStatus[] = ["ACTIVE", "INACTIVE"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function invalidResponse(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected booking date blocks response.",
  });
}

function parseActor(value: unknown) {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    typeof value.name !== "string"
  )
    invalidResponse();
  return { id: value.id as string, name: value.name as string };
}

export function parseBookingDateBlock(value: unknown): BookingDateBlock {
  if (!isRecord(value)) invalidResponse();
  const valid =
    typeof value.id === "string" &&
    typeof value.startDate === "string" &&
    typeof value.endDate === "string" &&
    (typeof value.reason === "string" || value.reason === null) &&
    statuses.includes(value.status as BookingDateBlockStatus) &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string" &&
    (typeof value.deactivatedAt === "string" || value.deactivatedAt === null) &&
    isRecord(value.createdBy) &&
    (value.deactivatedBy === null || isRecord(value.deactivatedBy));
  if (!valid) invalidResponse();
  const createdBy = parseActor(value.createdBy);
  const deactivatedBy =
    value.deactivatedBy === null ? null : parseActor(value.deactivatedBy);
  return {
    id: value.id as string,
    startDate: value.startDate as string,
    endDate: value.endDate as string,
    reason: value.reason as string | null,
    status: value.status as BookingDateBlockStatus,
    createdBy,
    deactivatedBy,
    createdAt: value.createdAt as string,
    deactivatedAt: value.deactivatedAt as string | null,
    updatedAt: value.updatedAt as string,
  };
}

function parseList(value: unknown): BookingDateBlockList {
  if (!isRecord(value) || !Array.isArray(value.data)) invalidResponse();
  return { data: value.data.map(parseBookingDateBlock) };
}

export async function listBookingDateBlocks(
  query: ListBookingDateBlocksQuery = {},
): Promise<BookingDateBlockList> {
  const params = new URLSearchParams();
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  if (query.status) params.set("status", query.status);
  const suffix = params.toString() ? `?${params.toString()}` : "";
  return parseList(await apiRequest<unknown>(`/booking-date-blocks${suffix}`));
}

export async function createBookingDateBlock(
  input: CreateBookingDateBlockInput,
): Promise<BookingDateBlock> {
  return parseBookingDateBlock(
    await apiRequest<unknown>("/booking-date-blocks", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  );
}

export async function deactivateBookingDateBlock(
  id: string,
): Promise<BookingDateBlock> {
  return parseBookingDateBlock(
    await apiRequest<unknown>(
      `/booking-date-blocks/${encodeURIComponent(id)}/deactivate`,
      { method: "POST" },
    ),
  );
}
