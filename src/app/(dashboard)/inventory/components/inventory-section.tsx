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
      <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
        <Input placeholder="Search items..." style={{ maxWidth: 300 }} />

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
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>
              {i.id}
            </span>,
            <span style={{ fontWeight: 500 }}>{i.name}</span>,
            i.category,
            i.unit,
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontWeight: 600,
                color:
                  i.status === "Out of Stock"
                    ? "#b91c1c"
                    : i.status === "Low Stock"
                      ? "#525252"
                      : "#171717",
              }}
            >
              {i.qty}
            </span>,
            i.minStock.toString(),
            i.maxStock.toString(),
            i.unitCost,
            i.totalValue,
            <StatusBadge status={i.status} />,
            <div style={{ display: "flex", gap: 6 }}>
              <ActionBtn label="Edit" />
              <ActionBtn label="Delete" color="#b91c1c" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
