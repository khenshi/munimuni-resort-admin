import { PlannedModule } from "../components/planned-module";
import type { PlannedAction } from "../components/planned-actions";

const actions: PlannedAction[] = [
  {
    label: "Add equipment",
    submitLabel: "Add equipment",
    fields: [
      { label: "Equipment name", placeholder: "Enter equipment name" },
      { label: "Category", placeholder: "Enter category" },
      { label: "Hourly fee", placeholder: "Enter amount" },
      { label: "Security deposit", placeholder: "Enter amount" },
    ],
  },
  {
    label: "Return equipment",
    submitLabel: "Complete return",
    fields: [
      { label: "Rental reference", placeholder: "Enter rental reference" },
      {
        label: "Return condition",
        options: ["Good", "Damage reported", "Maintenance required"],
      },
      { label: "Return time", type: "time" },
    ],
  },
  {
    label: "New rental",
    submitLabel: "Start rental",
    fields: [
      { label: "Equipment", placeholder: "Search equipment" },
      { label: "Guest or booking reference", placeholder: "Enter reference" },
      { label: "Rental duration", placeholder: "Enter hours" },
      { label: "Security deposit", placeholder: "Enter amount" },
    ],
  },
];

const sections = [
  {
    label: "Equipment Catalog",
    description:
      "Equipment and current availability will appear here after catalog integration.",
  },
  {
    label: "Rentals & Returns",
    description:
      "Rental and return logs will appear here after the equipment workflow is connected.",
  },
  {
    label: "Fees & Deposits",
    description:
      "Hourly fees and security-deposit records will appear here after pricing and payment integration.",
  },
  {
    label: "Damage & Maintenance",
    description:
      "Damage reports and maintenance states will appear here after maintenance integration.",
  },
];

export default function Page() {
  return (
    <PlannedModule
      title="Rentals & equipment"
      actions={actions}
      sections={sections}
    />
  );
}
