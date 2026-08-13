import { PlannedModule } from "../components/planned-module";
import type { PlannedAction } from "../components/planned-actions";

const actions: PlannedAction[] = [
  {
    label: "Record attendance",
    submitLabel: "Record attendance",
    fields: [
      { label: "Employee", placeholder: "Search employee" },
      { label: "Date", type: "date" },
      { label: "Clock-in time", type: "time" },
      { label: "Clock-out time", type: "time" },
    ],
  },
  {
    label: "Approve leave",
    submitLabel: "Approve leave",
    fields: [
      { label: "Employee", placeholder: "Search employee" },
      { label: "Start date", type: "date" },
      { label: "End date", type: "date" },
      { label: "Leave type", placeholder: "Enter leave type" },
    ],
  },
  {
    label: "Process payroll",
    submitLabel: "Process payroll",
    fields: [
      { label: "Pay period start", type: "date" },
      { label: "Pay period end", type: "date" },
      { label: "Department", placeholder: "Enter department" },
    ],
  },
  {
    label: "Add employee",
    submitLabel: "Create employee record",
    fields: [
      { label: "Full name", placeholder: "Enter full name" },
      {
        label: "Email address",
        type: "email",
        placeholder: "Enter email address",
      },
      { label: "Department", placeholder: "Enter department" },
      { label: "Position", placeholder: "Enter position" },
    ],
  },
];

const sections = [
  {
    label: "Staff Profiles",
    description:
      "Employee profiles and account records will appear here after staff integration.",
  },
  {
    label: "Schedules",
    description:
      "Shift schedules will appear here after workforce scheduling is connected.",
  },
  {
    label: "Attendance",
    description:
      "Clock-in, clock-out, and late-arrival records will appear here after attendance integration.",
  },
  {
    label: "Leave",
    description:
      "Leave requests and approval state will appear here after leave management is connected.",
  },
  {
    label: "Payroll",
    description:
      "Bi-weekly payroll and deduction records will appear here after payroll integration.",
  },
];

export default function Page() {
  return (
    <PlannedModule title="Staff & HRIS" actions={actions} sections={sections} />
  );
}
