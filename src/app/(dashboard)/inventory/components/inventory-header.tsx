import { PageHeader } from "@/components/ui";

export function InventoryHeader({
  tab,
}: {
  tab: "movements" | "materials" | "balances";
}) {
  return (
    <PageHeader
      title="Inventory"
      description={
        tab === "balances"
          ? "See current material quantities and availability at each location."
          : tab === "movements"
            ? "Record stock movements and review inventory history."
            : "Manage housekeeping materials, stock levels, and units of measure."
      }
    />
  );
}
