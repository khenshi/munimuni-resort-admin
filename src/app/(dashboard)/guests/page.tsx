import { PlannedModule } from "../components/planned-module";
import type { PlannedAction } from "../components/planned-actions";

const actions: PlannedAction[] = [
  {
    label: "Register walk-in",
    submitLabel: "Register walk-in",
    fields: [
      { label: "Guest name", placeholder: "Enter full name" },
      {
        label: "Contact number",
        type: "tel",
        placeholder: "Enter contact number",
      },
      {
        label: "Visit type",
        options: ["Day tour", "Overnight"],
      },
      { label: "Arrival date", type: "date" },
    ],
  },
  {
    label: "Add guest",
    submitLabel: "Create guest profile",
    fields: [
      { label: "Full name", placeholder: "Enter full name" },
      {
        label: "Email address",
        type: "email",
        placeholder: "Enter email address",
      },
      {
        label: "Contact number",
        type: "tel",
        placeholder: "Enter contact number",
      },
    ],
  },
];

const sections = [
  {
    label: "Guest Directory",
    description:
      "Guest profiles will appear here after the customer and guest contracts are available.",
  },
  {
    label: "Stay History",
    description:
      "Contract-backed stay history will appear here after booking and guest integration.",
  },
  {
    label: "Feedback",
    description:
      "Guest feedback and review analysis will appear here after feedback collection is connected.",
  },
  {
    label: "Communications",
    description:
      "Guest communication records will appear here after the messaging service is integrated.",
  },
];

export default function Page() {
  return (
    <PlannedModule
      title="Guest directory"
      actions={actions}
      sections={sections}
    />
  );
}
