import type { ReservationStatus } from "@/lib/reservations/types";

export interface GuestProfile {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string | null;
  reservationCount: number;
  lastReservationAt: string | null;
  createdAt: string;
  updatedAt: string;
}
export interface GuestReservationHistory {
  id: string;
  bookingReference: string;
  packageName: string;
  startDate: string;
  endDate: string;
  guestCount: number;
  status: ReservationStatus;
  totalAmount: string;
  createdAt: string;
}
export interface GuestProfileDetail extends GuestProfile {
  reservations: GuestReservationHistory[];
}
export interface GuestList {
  data: GuestProfile[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
export interface GuestListQuery {
  search?: string;
  page?: number;
  limit?: number;
}
export interface UpdateGuestProfileInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  address?: string | null;
}
