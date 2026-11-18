export type BookingDateBlockStatus = "ACTIVE" | "INACTIVE";

export interface BookingDateBlockActor {
  id: string;
  name: string;
}

export interface BookingDateBlock {
  id: string;
  /** The end date is exclusive in the backend contract. */
  startDate: string;
  endDate: string;
  reason: string | null;
  status: BookingDateBlockStatus;
  createdBy: BookingDateBlockActor;
  deactivatedBy: BookingDateBlockActor | null;
  createdAt: string;
  deactivatedAt: string | null;
  updatedAt: string;
}

export interface BookingDateBlockList {
  data: BookingDateBlock[];
}

export interface ListBookingDateBlocksQuery {
  from?: string;
  to?: string;
  status?: BookingDateBlockStatus;
}

export interface CreateBookingDateBlockInput {
  startDate: string;
  /** The end date is exclusive in the backend contract. */
  endDate: string;
  reason?: string;
}

export type BookingDateBlockConflictKind =
  "RESERVATION" | "CHECKOUT_HOLD" | "BOOKING_CHANGE_HOLD";

export interface BookingDateBlockConflict {
  kind: BookingDateBlockConflictKind;
  reference: string;
  status: string;
  packageName: string;
  packageType: "DAY_TOUR" | "OVERNIGHT";
  startDate: string;
  /** The end date is exclusive in the backend contract. */
  endDate: string;
  guestCount: number;
  contactName: string | null;
  contactEmail: string | null;
  expiresAt: string | null;
}
