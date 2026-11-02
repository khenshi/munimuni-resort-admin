import { PageHeader } from "@/components/ui";

export function InventoryHeader({ tab }: { tab: "movements" | "materials" }) {
  return (
    <PageHeader
      title="Inventory"
      description={
        tab === "movements"
          ? "Record stock movements and review inventory history."
          : "Manage housekeeping materials, stock levels, and units of measure."
      }
    />
  );
}
