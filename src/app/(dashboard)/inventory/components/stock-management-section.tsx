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
      <div className="flex [gap:12px] [margin-bottom:24px]">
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
                  background:
                    a.activity === "Stock In"
                      ? "var(--color-border-soft)"
                      : "var(--color-destructive-soft)",
                  color:
                    a.activity === "Stock In"
                      ? "var(--color-status-neutral)"
                      : "var(--color-destructive)",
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
              <span className="font-mono [font-size:11px] [padding:2px_8px] [border-radius:4px] bg-primary-soft text-primary">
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
