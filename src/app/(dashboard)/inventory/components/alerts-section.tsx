"use client";

import { Btn, Table, StatusBadge, Card, SectionDivider } from "@/components/ui";
import { inventoryList } from "../data";

export function AlertsSection() {
  return (
    <>
      <SectionDivider label="Low Stock Alerts" />
      <Card>
        <Table
          headers={[
            "Item Name",
            "Current Qty",
            "Minimum Qty",
            "Status",
            "Action",
          ]}
          rows={inventoryList
            .filter(
              (i) => i.status === "Low Stock" || i.status === "Out of Stock",
            )
            .map((i) => [
              <span style={{ fontWeight: 500 }}>{i.name}</span>,
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  color: "#b91c1c",
                  fontWeight: 700,
                }}
              >
                {i.qty}
              </span>,
              i.minStock.toString(),
              <StatusBadge status={i.status} />,
              <Btn size="sm">Restock</Btn>,
            ])}
        />
      </Card>
      <SectionDivider label="Out of Stock Items" />
      <Card>
        <Table
          headers={["Item Name", "Last Available Date", "Action"]}
          rows={inventoryList
            .filter((i) => i.status === "Out of Stock")
            .map((i) => [
              <span style={{ fontWeight: 500 }}>{i.name}</span>,
              "Jul 31, 2024",
              <Btn size="sm">Create Purchase Order</Btn>,
            ])}
        />
      </Card>
    </>
  );
}
