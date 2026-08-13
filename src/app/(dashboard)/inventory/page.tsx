import { PlannedModule } from "../components/planned-module";
import type { PlannedAction } from "../components/planned-actions";

const actions: PlannedAction[] = [
  {
    label: "Stock out",
    submitLabel: "Record stock out",
    fields: [
      { label: "Item", placeholder: "Search inventory item" },
      { label: "Quantity", placeholder: "Enter quantity" },
      { label: "Destination", placeholder: "Enter room or department" },
      { label: "Requested by", placeholder: "Enter staff member" },
    ],
  },
  {
    label: "Stock in",
    submitLabel: "Record stock in",
    fields: [
      { label: "Item", placeholder: "Search inventory item" },
      { label: "Quantity", placeholder: "Enter quantity" },
      { label: "Storage location", placeholder: "Enter stockroom location" },
      { label: "Expiration date", type: "date" },
    ],
  },
  {
    label: "Add item",
    submitLabel: "Add inventory item",
    fields: [
      { label: "Item name", placeholder: "Enter item name" },
      { label: "Category", placeholder: "Enter category" },
      { label: "Unit of measure", placeholder: "Enter unit" },
      { label: "Low-stock threshold", placeholder: "Enter threshold" },
    ],
  },
];

const sections = [
  {
    label: "Stock",
    description:
      "Consumables, room assets, and stock quantities will appear here after inventory integration.",
  },
  {
    label: "Movements",
    description:
      "Withdrawals, receipts, transfers, and room asset movements will appear here after movement-ledger integration.",
  },
  {
    label: "Expiration",
    description:
      "Expiration dates and related alerts will appear here when inventory batches are connected.",
  },
  {
    label: "Reconciliation",
    description:
      "Physical stock reconciliation will be available here after the inventory workflow is implemented.",
  },
  {
    label: "Alerts",
    description:
      "Low-stock and expiration alerts will appear here when real thresholds and stock data are available.",
  },
];

export default function Page() {
  return (
    <PlannedModule title="Inventory" actions={actions} sections={sections} />
  );
}
