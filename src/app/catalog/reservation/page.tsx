import type { Metadata } from "next";
import { ReservationFollowUpView } from "./reservation-follow-up-view";

export const metadata: Metadata = {
  title: "Manage an existing reservation · Muni-Muni Beach Resort",
  description:
    "Look up a Muni-Muni reservation, guest list, payment proof history, and remaining balance.",
};

export default function ReservationPage() {
  return <ReservationFollowUpView />;
}
