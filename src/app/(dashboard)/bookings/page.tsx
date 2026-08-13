import { PlannedModule } from "../components/planned-module";
import type { PlannedAction } from "../components/planned-actions";

const actions: PlannedAction[] = [
  {
    label: "Add reservation",
    submitLabel: "Create reservation",
    fields: [
      { label: "Guest name", placeholder: "Enter guest name" },
      {
        label: "Booking type",
        options: ["Day tour", "Overnight"],
      },
      { label: "Check-in date", type: "date" },
      { label: "Check-out date", type: "date" },
    ],
  },
];

const sections = [
  {
    label: "Reservations",
    description:
      "Online, administrative, overnight, day-tour, cancellation, and walk-in reservations will appear here after the booking API is integrated.",
  },
  {
    label: "Accommodations & Rates",
    description:
      "Contract-backed accommodation availability and rates will appear here after catalog integration.",
  },
  {
    label: "Add-ons & Packages",
    description:
      "Available packages and reservation add-ons will appear here after the package API is integrated.",
  },
  {
    label: "Payment Status",
    description:
      "Reservation payment initiation and status will appear here after payment integration.",
  },
  {
    label: "Communications",
    description:
      "Reservation messages and delivery history will appear here when communications are connected.",
  },
];

export default function Page() {
  return (
    <PlannedModule title="Reservations" actions={actions} sections={sections} />
  );
}
