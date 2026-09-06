export type ReservationStatus =
  "PENDING" | "CONFIRMED" | "REJECTED" | "CANCELLED" | "EXPIRED";

export type MutableReservationStatus = Exclude<ReservationStatus, "EXPIRED">;
export type ReservationType = "DAY_TOUR" | "OVERNIGHT";
export type ReservationPricingMode = "PER_PERSON" | "FIXED";
export type PaymentState = "UNPAID" | "PARTIALLY_PAID" | "PAID" | "REFUNDED";

export interface ReservationPackage {
  id: string;
  name: string;
  type: ReservationType;
  pricingMode: ReservationPricingMode;
  basePrice: string | null;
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
  paymentDeadline: string;
  satisfied: boolean;
}

export interface StaffReservation {
  id: string;
  bookingReference: string;
  status: ReservationStatus;
  package: ReservationPackage;
  stay: {
    startDate: string;
    endDate: string;
    guestCount: number;
  };
  contact: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
  };
  specialRequests: string | null;
  occupantRegistration: {
    expectedCount: number;
    registeredCount: number;
    complete: boolean;
  };
  pricing: {
    chargedEntranceGuestCount: number;
    packageSubtotal: string;
    entranceSubtotal: string;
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

export interface ReservationListQuery {
  search?: string;
  status?: ReservationStatus;
  type?: ReservationType;
  from?: string;
  to?: string;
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

export interface CreateReservationInput {
  packageId: string;
  startDate: string;
  endDate?: string;
  guestCount: number;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  phoneVerificationId: string;
  specialRequests: string | null;
}

export interface ReservationAssignmentInput {
  accommodationTypeId: string;
  unitIds: string[];
}

export interface ExtendPaymentDeadlineInput {
  paymentDeadline: string;
  reason: string;
}
