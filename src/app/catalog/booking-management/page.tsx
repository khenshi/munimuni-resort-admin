import type { Metadata } from "next";
import { BookingManagementView } from "./booking-management-view";

export const metadata: Metadata = {
  title: "Booking management | Muni-Muni Resort",
  description: "Request a change or cancellation for an existing reservation.",
};

export default function BookingManagementPage() {
  return <BookingManagementView />;
}
