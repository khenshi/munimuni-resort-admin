"use client";

import { Btn, Table, Card } from "@/components/ui";
import { recentActivity } from "../data";

interface StockManagementSectionProps {
  setShowStockInModal: (value: boolean) => void;
  setShowStockOutModal: (value: boolean) => void;
}

export function StockManagementSection({
  setShowStockInModal,
  setShowStockOutModal,
}: StockManagementSectionProps) {
  return (
    <>
      <div style={{ display: "flex", gap: 12, marginBottom: 24 }}>
        <Btn onClick={() => setShowStockInModal(true)}>+ Stock In</Btn>
        <Btn variant="secondary" onClick={() => setShowStockOutModal(true)}>
          Stock Out
        </Btn>
        <Btn variant="secondary">Stock Adjustment</Btn>
      </div>

      <Card title="Stock Movement History">
        <Table
          headers={["Item", "Activity", "Quantity", "Date", "User", "Notes"]}
          rows={[
            ...recentActivity.map((a) => [
              a.item,
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  padding: "2px 8px",
                  borderRadius: 4,
                  background: a.activity === "Stock In" ? "#f0f0f0" : "#fef2f2",
                  color: a.activity === "Stock In" ? "#171717" : "#b91c1c",
                }}
              >
                {a.activity}
              </span>,
              a.qty.toString(),
              a.date,
              a.by,
              "—",
            ]),
            [
              "Toilet Paper",
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  padding: "2px 8px",
                  borderRadius: 4,
                  background: "#e8f2f9",
                  color: "#1470af",
                }}
              >
                Adjustment
              </span>,
              "+20",
              "Jul 30, 2024",
              "Admin",
              "Quarterly count correction",
            ],
          ]}
        />
      </Card>
    </>
  );
}
