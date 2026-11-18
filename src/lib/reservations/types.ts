import type { VoucherPricing } from "@/lib/pricing/voucher-evidence";
import type { BookingExtraSnapshot } from "@/lib/booking-extras";
import type { PricingBreakdown } from "@/lib/pricing/types";

export type ReservationStatus =
  "CONFIRMED" | "CHECKED_IN" | "CHECKED_OUT" | "CANCELLED";
export type ReservationChangeStatus =
  "NONE" | "PENDING_REVIEW" | "AWAITING_CONTACT";

export type ReservationType = "DAY_TOUR" | "OVERNIGHT";
export type ReservationPricingMode = "PER_PERSON" | "FIXED";
export type PaymentState = "UNPAID" | "PARTIALLY_PAID" | "PAID" | "REFUNDED";

export interface ReservationPackage {
  id: string;
  name: string;
  type: ReservationType;
  pricingMode: ReservationPricingMode;
  basePrice: string | null;
  additionalGuestPrice?: string | null;
  entrancePricePerGuest: string | null;
  includedGuests: number | null;
  inclusions: string[];
  accommodationRequirements: Array<{
    accommodationTypeId: string;
    accommodationTypeName: string;
    maxGuestsPerUnit: number;
    quantity: number;
  }>;
}

export interface PaymentSummary {
  paidAmount: string;
  refundedAmount: string;
  netPaidAmount: string;
  balanceDue: string;
  state: PaymentState;
}

export interface ReservationDeposit {
  percentage: number;
  requiredAmount: string;
  satisfied: boolean;
}

export interface StaffReservation {
  id: string;
  bookingReference: string;
  bookingType?: "ADVANCE_RESERVATION" | "WALK_IN";
  bookingVersion: number;
  changeStatus: ReservationChangeStatus;
  status: ReservationStatus;
  package: ReservationPackage;
  stay: {
    startDate: string;
    endDate: string;
    guestCount: number;
    numberOfNights: number;
  };
  schedule: {
    checkInTime: string;
    checkOutTime: string;
    timezone: "Asia/Manila";
    scheduledCheckInAt: string;
    scheduledCheckOutAt: string;
  };
  lifecycle: {
    checkedInAt: string | null;
    checkedOutAt: string | null;
    checkedInByUserId: string | null;
    checkedOutByUserId: string | null;
  };
  contact: {
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string;
  };
  specialRequests: string | null;
  extras: BookingExtraSnapshot[];
  occupantRegistration: {
    expectedCount: number;
    registeredCount: number;
    complete: boolean;
  };
  pricing: VoucherPricing & {
    breakdown: PricingBreakdown | null;
    chargedEntranceGuestCount: number;
    chargedAdditionalGuestCount?: number;
    packageSubtotal: string;
    entranceSubtotal: string;
    additionalGuestSubtotal?: string;
    extrasSubtotal: string;
    totalAmount: string;
  };
  paymentSummary: PaymentSummary;
  deposit: ReservationDeposit;
  internalNotes: string | null;
  unitAssignments: Array<{
    id: string;
    accommodationType: { id: string; name: string };
    unit: { id: string; code: string; name: string };
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface WalkInPaymentEvidenceResponse {
  evidence: { url: string; expiresAt: string } | null;
}

export interface ReservationListQuery {
  search?: string;
  status?: ReservationStatus;
  type?: ReservationType;
  from?: string;
  to?: string;
  overdue?: boolean;
  page?: number;
  limit?: number;
}

export interface ReservationList {
  data: StaffReservation[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ReservationAssignmentInput {
  accommodationTypeId: string;
  unitIds: string[];
}

export type StayReadinessBlocker =
  | "BOOKING_REQUEST_PENDING"
  | "AWAITING_CONTACT"
  | "BOOKING_PAYMENT_PENDING"
  | "REFUND_PAYOUT_DUE"
  | "WRONG_STATUS"
  | "OUTSIDE_BOOKED_DATES"
  | "BEFORE_CHECK_IN_TIME"
  | "CHECK_IN_WINDOW_ENDED"
  | "INCOMPLETE_OCCUPANTS"
  | "PAYMENT_DUE"
  | "INVALID_ASSIGNMENTS"
  | "UNIT_OCCUPIED"
  | "RENTAL_ITEMS_OUTSTANDING"
  | "RENTAL_PAYMENT_DUE"
  | "ROOM_MATERIAL_INSPECTION_REQUIRED";

export interface StayRoomMaterialInspectionLineInput {
  materialId: string;
  usableQuantity: string;
  damagedQuantity: string;
  missingQuantity: string;
  note?: string | null;
}

export interface StayRoomMaterialInspectionInput {
  accommodationUnitId: string;
  lines: StayRoomMaterialInspectionLineInput[];
}

export interface StayRoomMaterialIssueLineInput {
  materialId: string;
  quantity: string;
}

export interface StayRoomMaterialIssueInput {
  accommodationUnitId: string;
  lines: StayRoomMaterialIssueLineInput[];
}

export interface StayCheckInInput {
  operationKey?: string;
  roomMaterials?: StayRoomMaterialIssueInput[];
}

export interface StayCheckoutInput {
  operationKey?: string;
  inspection?: StayRoomMaterialInspectionInput[];
}

export interface StayCheckoutRoom {
  accommodationUnit: { id: string; code: string; name: string };
  materials: Array<{
    material: {
      id: string;
      sku: string;
      name: string;
      kind: "CONSUMABLE" | "REUSABLE";
      purpose: "WORK_SUPPLY" | "LINEN";
      unit: { id: string; code: string; symbol: string | null };
    };
    requiredQuantity: string;
    currentQuantity: string;
  }>;
}

export interface StayCheckInRoom {
  accommodationUnit: { id: string; code: string; name: string };
  materials: Array<{
    material: {
      id: string;
      sku: string;
      name: string;
      kind: "CONSUMABLE" | "REUSABLE";
      purpose: "WORK_SUPPLY" | "LINEN";
      unit: { id: string; code: string; symbol: string | null };
    };
    requiredQuantity: string;
    currentQuantity: string;
    availableQuantity: string;
  }>;
}

export type StayReadinessWarning = "HOUSEKEEPING_PENDING";

export interface StayReadiness {
  reservationId: string;
  status: ReservationStatus;
  evaluatedAt: string;
  schedule: StaffReservation["schedule"];
  overdue: boolean;
  occupantRegistration: StaffReservation["occupantRegistration"];
  paymentSummary: PaymentSummary;
  checkIn: {
    eligible: boolean;
    blockers: StayReadinessBlocker[];
    warnings: StayReadinessWarning[];
    rooms: StayCheckInRoom[];
  };
  checkOut: {
    eligible: boolean;
    blockers: StayReadinessBlocker[];
    rooms: StayCheckoutRoom[];
  };
}
