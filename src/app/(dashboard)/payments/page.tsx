import { PlannedModule } from "../components/planned-module";
import type { PlannedAction } from "../components/planned-actions";

const actions: PlannedAction[] = [
  {
    label: "Issue refund",
    submitLabel: "Issue refund",
    fields: [
      { label: "Payment reference", placeholder: "Enter payment reference" },
      { label: "Refund amount", placeholder: "Enter amount" },
      { label: "Reason", placeholder: "Enter refund reason" },
    ],
  },
  {
    label: "Generate report",
    submitLabel: "Generate report",
    fields: [
      {
        label: "Report type",
        options: ["Revenue", "Occupancy", "Collections"],
      },
      { label: "Start date", type: "date" },
      { label: "End date", type: "date" },
    ],
  },
  {
    label: "Export reports",
    submitLabel: "Export report",
    fields: [
      {
        label: "Report",
        options: ["Revenue", "Occupancy", "Collections"],
      },
      { label: "Format", options: ["CSV", "PDF"] },
    ],
  },
  {
    label: "Record payment",
    submitLabel: "Record payment",
    fields: [
      { label: "Booking reference", placeholder: "Enter booking reference" },
      { label: "Amount", placeholder: "Enter amount" },
      {
        label: "Payment method",
        options: ["Cash", "GCash", "Bank transfer"],
      },
      {
        label: "Provider reference",
        placeholder: "Enter reference, if applicable",
      },
    ],
  },
];

const sections = [
  {
    label: "Payments",
    description:
      "Cash, GCash, and bank-transfer records will appear here after payment-ledger integration.",
  },
  {
    label: "Verification & Reconciliation",
    description:
      "Payment verification and reconciliation queues will appear here when accounting workflows are connected.",
  },
  {
    label: "Revenue & Occupancy",
    description:
      "Revenue and occupancy reports will appear here when contract-backed reporting data is available.",
  },
  {
    label: "Refunds",
    description:
      "Refund records and protected refund actions will appear here after authorization and ledger integration.",
  },
  {
    label: "Exports",
    description:
      "Financial exports will be available here after report generation is implemented.",
  },
];

export default function Page() {
  return (
    <PlannedModule
      title="Revenue & collections"
      actions={actions}
      sections={sections}
    />
  );
}
