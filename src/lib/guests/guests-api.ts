import { ApiRequestError, apiRequest } from "@/lib/api";
import type { ReservationStatus } from "@/lib/reservations/types";
import type {
  GuestList,
  GuestListQuery,
  GuestProfile,
  GuestProfileDetail,
  GuestReservationHistory,
  OccupantCategory,
  OccupantRegistration,
  ReservationOccupant,
  ReservationOccupantInput,
  UpdateGuestProfileInput,
} from "./types";

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function nullable(value: unknown): value is string | null {
  return typeof value === "string" || value === null;
}
function status(value: unknown): value is ReservationStatus {
  return [
    "PENDING",
    "CONFIRMED",
    "CHECKED_IN",
    "CHECKED_OUT",
    "REJECTED",
    "CANCELLED",
    "EXPIRED",
  ].includes(String(value));
}
function invalid(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected guest response.",
  });
}
function profile(value: unknown): GuestProfile {
  if (
    !record(value) ||
    typeof value.id !== "string" ||
    typeof value.firstName !== "string" ||
    typeof value.lastName !== "string" ||
    typeof value.email !== "string" ||
    typeof value.phone !== "string" ||
    !nullable(value.address) ||
    typeof value.reservationCount !== "number" ||
    !nullable(value.lastReservationAt) ||
    typeof value.createdAt !== "string" ||
    typeof value.updatedAt !== "string"
  )
    invalid();
  return value as unknown as GuestProfile;
}
function history(value: unknown): value is GuestReservationHistory {
  return (
    record(value) &&
    typeof value.id === "string" &&
    typeof value.bookingReference === "string" &&
    typeof value.packageName === "string" &&
    typeof value.startDate === "string" &&
    typeof value.endDate === "string" &&
    typeof value.guestCount === "number" &&
    status(value.status) &&
    typeof value.totalAmount === "string" &&
    typeof value.createdAt === "string"
  );
}
function detail(value: unknown): GuestProfileDetail {
  const base = profile(value);
  if (
    !record(value) ||
    !Array.isArray(value.reservations) ||
    !value.reservations.every(history)
  )
    invalid();
  return { ...base, reservations: value.reservations };
}
export async function listGuests(
  query: GuestListQuery = {},
): Promise<GuestList> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  const suffix = params.size ? `?${params.toString()}` : "";
  const value = await apiRequest<unknown>(`/guests${suffix}`);
  if (!record(value) || !Array.isArray(value.data)) invalid();
  const pagination = value.pagination;
  if (
    !record(pagination) ||
    !["page", "limit", "total", "totalPages"].every(
      (key) => typeof pagination[key] === "number",
    )
  )
    invalid();
  return {
    data: value.data.map(profile),
    pagination: pagination as unknown as GuestList["pagination"],
  };
}
export async function getGuest(id: string): Promise<GuestProfileDetail> {
  return detail(await apiRequest<unknown>(`/guests/${encodeURIComponent(id)}`));
}
export async function updateGuest(
  id: string,
  input: UpdateGuestProfileInput,
): Promise<GuestProfile> {
  return profile(
    await apiRequest<unknown>(`/guests/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  );
}

function category(value: unknown): value is OccupantCategory {
  return value === "ADULT" || value === "MINOR";
}
function occupant(value: unknown): value is ReservationOccupant {
  return (
    record(value) &&
    typeof value.id === "string" &&
    typeof value.firstName === "string" &&
    typeof value.lastName === "string" &&
    category(value.category) &&
    nullable(value.dateOfBirth) &&
    nullable(value.email) &&
    nullable(value.phone)
  );
}
function registration(value: unknown): OccupantRegistration {
  if (
    !record(value) ||
    typeof value.bookingReference !== "string" ||
    typeof value.expectedCount !== "number" ||
    typeof value.registeredCount !== "number" ||
    typeof value.complete !== "boolean" ||
    !Array.isArray(value.occupants) ||
    !value.occupants.every(occupant)
  )
    invalid();
  return value as unknown as OccupantRegistration;
}
export async function getReservationOccupants(
  reservationId: string,
): Promise<OccupantRegistration> {
  return registration(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(reservationId)}/occupants`,
    ),
  );
}
export async function replaceReservationOccupants(
  reservationId: string,
  occupants: ReservationOccupantInput[],
): Promise<OccupantRegistration> {
  return registration(
    await apiRequest<unknown>(
      `/reservations/${encodeURIComponent(reservationId)}/occupants`,
      { method: "PUT", body: JSON.stringify({ occupants }) },
    ),
  );
}
