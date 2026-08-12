"use client";

import { Button, Table, Card } from "@/components/ui";
import { recentActivity } from "../data";

interface StockManagementSectionProps {
  setShowStockInDialog: (value: boolean) => void;
  setShowStockOutDialog: (value: boolean) => void;
}

export function StockManagementSection({
  setShowStockInDialog,
  setShowStockOutDialog,
}: StockManagementSectionProps) {
  return (
    <>
      <div className="flex gap-3 mb-6">
        <Button onClick={() => setShowStockInDialog(true)}>+ Stock In</Button>
        <Button variant="secondary" onClick={() => setShowStockOutDialog(true)}>
          Stock Out
        </Button>
        <Button variant="secondary">Stock Adjustment</Button>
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
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-primary-soft text-primary">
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
