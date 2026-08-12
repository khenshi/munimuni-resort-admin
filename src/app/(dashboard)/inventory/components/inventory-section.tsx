"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  Input,
  Select,
  ActionBtn,
} from "@/components/ui";
import { inventoryList } from "../data";

interface InventorySectionProps {
  setShowAddModal: (value: boolean) => void;
}

export function InventorySection({ setShowAddModal }: InventorySectionProps) {
  return (
    <>
      <div className="flex [gap:12px] [margin-bottom:20px]">
        <Input placeholder="Search items..." className="[max-width:300px]" />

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

        <Btn onClick={() => setShowAddModal(true)}>+ Add Item</Btn>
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
            <span className="font-mono [font-size:11px]">{i.id}</span>,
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
            <StatusBadge status={i.status} />,
            <div className="flex [gap:6px]">
              <ActionBtn label="Edit" />
              <ActionBtn label="Delete" tone="destructive" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
