import { ApiRequestError, apiRequest } from "@/lib/api";
import type { AccommodationUnitStatus } from "./types";

type Replacement = { id: string; code: string; name: string };
export interface DeactivationImpact {
  assignmentId: string;
  kind: "RESERVATION" | "PAYMENT_REQUEST";
  reservationId: string | null;
  bookingReference: string | null;
  paymentRequestId: string | null;
  paymentRequestReference: string | null;
  status: string;
  startDate: string;
  endDate: string;
  requiredCapacity: number;
  suggestedReplacement: Replacement | null;
  blocker:
    "CHECKED_IN" | "NO_COMPATIBLE_REPLACEMENT" | "INVALID_ASSIGNMENT" | null;
}
export interface DeactivationPreview {
  unit: Replacement & {
    status: AccommodationUnitStatus;
    accommodationTypeId: string;
  };
  previewToken: string;
  hasCheckedInOccupant: boolean;
  affectedReservations: DeactivationImpact[];
  validPaymentRequestHolds: DeactivationImpact[];
  unresolvedAssignmentIds: string[];
  catalogBlocker: string | null;
  canDeactivate: boolean;
}
export interface DeactivationInput {
  previewToken: string;
  reason: string;
  replacements: { assignmentId: string; replacementUnitId: string }[];
}
const record = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const strings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");
const nullableString = (v: unknown) => v === null || typeof v === "string";
const replacement = (v: unknown) =>
  record(v) && ["id", "code", "name"].every((k) => typeof v[k] === "string");
function invalid(): never {
  throw new ApiRequestError({
    status: 502,
    message: "The server returned an unexpected deactivation response.",
  });
}
function impact(v: unknown): boolean {
  return (
    record(v) &&
    typeof v.assignmentId === "string" &&
    ["RESERVATION", "PAYMENT_REQUEST"].includes(String(v.kind)) &&
    [
      "reservationId",
      "bookingReference",
      "paymentRequestId",
      "paymentRequestReference",
    ].every((k) => nullableString(v[k])) &&
    ["status", "startDate", "endDate"].every((k) => typeof v[k] === "string") &&
    typeof v.requiredCapacity === "number" &&
    Number.isInteger(v.requiredCapacity) &&
    v.requiredCapacity >= 0 &&
    (v.suggestedReplacement === null || replacement(v.suggestedReplacement)) &&
    (v.blocker === null ||
      [
        "CHECKED_IN",
        "NO_COMPATIBLE_REPLACEMENT",
        "INVALID_ASSIGNMENT",
      ].includes(String(v.blocker)))
  );
}
export function parseDeactivationPreview(v: unknown): DeactivationPreview {
  if (
    !record(v) ||
    !record(v.unit) ||
    !replacement(v.unit) ||
    !["ACTIVE", "INACTIVE", "MAINTENANCE"].includes(String(v.unit.status)) ||
    typeof v.unit.accommodationTypeId !== "string" ||
    typeof v.previewToken !== "string" ||
    !/^[a-f0-9]{64}$/.test(v.previewToken) ||
    typeof v.hasCheckedInOccupant !== "boolean" ||
    typeof v.canDeactivate !== "boolean" ||
    !nullableString(v.catalogBlocker) ||
    !strings(v.unresolvedAssignmentIds) ||
    !Array.isArray(v.affectedReservations) ||
    !v.affectedReservations.every(impact) ||
    !Array.isArray(v.validPaymentRequestHolds) ||
    !v.validPaymentRequestHolds.every(impact)
  )
    invalid();
  return v as unknown as DeactivationPreview;
}
export async function getDeactivationPreview(id: string) {
  return parseDeactivationPreview(
    await apiRequest<unknown>(
      `/accommodation-units/${encodeURIComponent(id)}/deactivation-preview`,
      { cache: "no-store" },
    ),
  );
}
export async function deactivateUnit(id: string, input: DeactivationInput) {
  const v = await apiRequest<unknown>(
    `/accommodation-units/${encodeURIComponent(id)}/deactivate`,
    { method: "POST", body: JSON.stringify(input) },
  );
  if (
    !record(v) ||
    v.unitId !== id ||
    v.status !== "INACTIVE" ||
    !Array.isArray(v.replacements) ||
    !v.replacements.every(
      (r) =>
        record(r) &&
        ["assignmentId", "originalUnitId", "replacementUnitId"].every(
          (k) => typeof r[k] === "string",
        ) &&
        nullableString(r.bookingReference) &&
        nullableString(r.paymentRequestReference),
    )
  )
    invalid();
}
export const deactivationBlockers: Record<string, string> = {
  CHECKED_IN:
    "Record guest departure through the existing workflow before deactivating this unit.",
  NO_COMPATIBLE_REPLACEMENT:
    "No compatible replacement is available. Resolve this booking before deactivating the unit.",
  INVALID_ASSIGNMENT:
    "Resolve the inconsistent booking or hold through its existing workflow.",
};
