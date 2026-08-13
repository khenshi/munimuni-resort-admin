import { PlannedModule } from "../components/planned-module";
import type { PlannedAction } from "../components/planned-actions";

const actions: PlannedAction[] = [
  {
    label: "Report maintenance",
    submitLabel: "Submit report",
    fields: [
      { label: "Room or area", placeholder: "Enter location" },
      { label: "Issue", placeholder: "Describe the issue" },
      { label: "Priority", options: ["Low", "Normal", "Urgent"] },
    ],
  },
  {
    label: "Assign staff",
    submitLabel: "Assign staff",
    fields: [
      { label: "Task reference", placeholder: "Enter task reference" },
      { label: "Staff member", placeholder: "Search staff member" },
    ],
  },
  {
    label: "Mark room ready",
    submitLabel: "Mark as ready",
    fields: [
      { label: "Room", placeholder: "Search room" },
      {
        label: "Inspection status",
        options: ["Inspection complete", "Inspection not required"],
      },
    ],
  },
  {
    label: "Create cleaning task",
    submitLabel: "Create task",
    fields: [
      { label: "Room", placeholder: "Search room" },
      { label: "Assigned staff", placeholder: "Search staff member" },
      { label: "Due date", type: "date" },
      { label: "Priority", options: ["Low", "Normal", "Urgent"] },
    ],
  },
];

const sections = [
  {
    label: "Task Queue",
    description:
      "Cleaning tasks and completion state will appear here after housekeeping integration.",
  },
  {
    label: "Assignments",
    description:
      "Staff assignments and responsibility tracking will appear here after staff integration.",
  },
  {
    label: "Room Readiness",
    description:
      "Room-readiness updates will appear here when accommodations and housekeeping are connected.",
  },
  {
    label: "Maintenance",
    description:
      "Maintenance reports raised by housekeeping will appear here after maintenance integration.",
  },
];

export default function Page() {
  return (
    <PlannedModule
      title="Rooms & tasks"
      actions={actions}
      sections={sections}
    />
  );
}
