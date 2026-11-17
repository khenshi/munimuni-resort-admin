import { ApiRequestError, apiRequest } from "@/lib/api";

export interface ReservationCharge {
  id: string;
  reservationId: string;
  bookingExtraId: string | null;
  name: string;
  description: string | null;
  quantity: number;
  unitPrice: string;
  subtotal: string;
  createdAt: string;
  recordedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
}
export interface AddReservationChargeInput {
  name: string;
  description: string | null;
  quantity: number;
  unitPrice: string;
  idempotencyKey: string;
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function money(value: unknown): value is string {
  return typeof value === "string" && /^(?:0|[1-9]\d{0,9})\.\d{2}$/.test(value);
}
function invalid(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected additional-charge response.",
  });
}
function parseCharge(value: unknown, reservationId: string): ReservationCharge {
  if (
    !record(value) ||
    typeof value.id !== "string" ||
    value.reservationId !== reservationId ||
    !(
      value.bookingExtraId === null || typeof value.bookingExtraId === "string"
    ) ||
    typeof value.name !== "string" ||
    !(value.description === null || typeof value.description === "string") ||
    typeof value.quantity !== "number" ||
    !Number.isInteger(value.quantity) ||
    value.quantity < 1 ||
    !money(value.unitPrice) ||
    !money(value.subtotal) ||
    typeof value.createdAt !== "string" ||
    Number.isNaN(Date.parse(value.createdAt)) ||
    !record(value.recordedBy) ||
    !["id", "firstName", "lastName", "email"].every(
      (key) =>
        typeof (value.recordedBy as Record<string, unknown>)[key] === "string",
    )
  )
    invalid();
  return value as unknown as ReservationCharge;
}
function path(reservationId: string) {
  return `/reservations/${encodeURIComponent(reservationId)}/additional-charges`;
}
export async function listReservationCharges(
  reservationId: string,
): Promise<ReservationCharge[]> {
  const result = await apiRequest<unknown>(path(reservationId));
  if (!record(result) || !Array.isArray(result.data)) invalid();
  return result.data.map((value) => parseCharge(value, reservationId));
}
export async function addReservationCharge(
  reservationId: string,
  input: AddReservationChargeInput,
): Promise<ReservationCharge> {
  return parseCharge(
    await apiRequest<unknown>(path(reservationId), {
      method: "POST",
      body: JSON.stringify(input),
    }),
    reservationId,
  );
}
