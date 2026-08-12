"use client";

import { Button, Table, Badge, Card, Input, Select } from "@/components/ui";
import { inventoryList } from "../data";
import { statusTone } from "../status";

interface InventorySectionProps {
  setShowAddDialog: (value: boolean) => void;
}

export function InventorySection({ setShowAddDialog }: InventorySectionProps) {
  return (
    <>
      <div className="flex gap-3 mb-5">
        <Input placeholder="Search items..." className="max-w-[300px]" />

        <Select
          options={[
            "All Categories",
            "F&B",
            "Cleaning Supplies",
            "Toiletries",
            "Office Supplies",
            "Maintenance Supplies",
            "Kitchen Supplies",
            "Pool Supplies",
            "Equipment Parts",
          ]}
        />

        <Select
          options={["All Statuses", "In Stock", "Low Stock", "Out of Stock"]}
        />

        <Button onClick={() => setShowAddDialog(true)}>+ Add Item</Button>
      </div>
      <Card>
        <Table
          headers={[
            "Item ID",
            "Item Name",
            "Category",
            "Unit",
            "Current Qty",
            "Min Stock",
            "Max Stock",
            "Unit Cost",
            "Total Value",
            "Status",
            "Actions",
          ]}
          rows={inventoryList.map((i) => [
            <span className="font-mono text-[11px]">{i.id}</span>,
            <span className="font-medium">{i.name}</span>,
            i.category,
            i.unit,
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontWeight: 600,
                color:
                  i.status === "Out of Stock"
                    ? "var(--color-destructive)"
                    : i.status === "Low Stock"
                      ? "var(--color-foreground-muted)"
                      : "var(--color-status-neutral)",
              }}
            >
              {i.qty}
            </span>,
            i.minStock.toString(),
            i.maxStock.toString(),
            i.unitCost,
            i.totalValue,
            <Badge tone={statusTone(i.status)}>{i.status}</Badge>,
            <div className="flex gap-1.5">
              <Button variant="link">Edit</Button>
              <Button variant="link" className="text-destructive">
                Delete
              </Button>
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
