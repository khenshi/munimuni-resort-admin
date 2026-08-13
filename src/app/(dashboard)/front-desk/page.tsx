import { PlannedModule } from "../components/planned-module";
import type { PlannedAction } from "../components/planned-actions";

const actions: PlannedAction[] = [
  {
    label: "New check-in",
    submitLabel: "Complete check-in",
    fields: [
      { label: "Booking reference", placeholder: "Enter booking reference" },
      { label: "Arrival time", type: "time" },
      {
        label: "Registration status",
        options: ["Pending", "Completed"],
      },
      {
        label: "Waiver status",
        options: ["Pending", "Signed"],
      },
    ],
  },
  {
    label: "New check-out",
    submitLabel: "Complete check-out",
    fields: [
      { label: "Booking reference", placeholder: "Enter booking reference" },
      { label: "Departure time", type: "time" },
      {
        label: "Balance settlement",
        options: ["Cash", "GCash", "Bank transfer"],
      },
      {
        label: "Room inspection",
        options: ["Pending", "Completed"],
      },
    ],
  },
];

const sections = [
  {
    label: "Arrivals",
    description:
      "Expected arrivals and check-in readiness will appear here after reservation integration.",
  },
  {
    label: "Departures",
    description:
      "Scheduled departures, remaining balances, and check-out readiness will appear here after integration.",
  },
  {
    label: "Walk-in Registration",
    description:
      "Walk-in guest registration will be available here when the workflow can be securely persisted.",
  },
  {
    label: "Registration & Waivers",
    description:
      "Digital registration details and waivers will appear here after guest-document integration.",
  },
];

export default function Page() {
  return (
    <PlannedModule
      title="Arrivals & departures"
      actions={actions}
      sections={sections}
    />
  );
}
