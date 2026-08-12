"use client";

import { Btn, Table, Card, TabBar, ActionBtn } from "@/components/ui";
import { promotions } from "../data";

export function PromotionsSection() {
  return (
    <>
      <TabBar
        tabs={["Coupon Codes", "Long Stay Discounts", "Last Minute Rates"]}
        active="Coupon Codes"
        onChange={() => {}}
      />

      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 16,
        }}
      >
        <Btn>+ Create Coupon</Btn>
      </div>
      <Card title="Active Promotions">
        <Table
          headers={[
            "Code",
            "Type",
            "Discount",
            "Expires",
            "Limit",
            "Used",
            "Actions",
          ]}
          rows={promotions.map((p) => [
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 12,
                background: "#efebe4",
                padding: "2px 8px",
                borderRadius: 4,
              }}
            >
              {p.code}
            </span>,
            p.type,
            p.discount,
            p.expires,
            p.limit,
            p.used,
            <div style={{ display: "flex", gap: 10 }}>
              <ActionBtn label="Edit" />
              <ActionBtn label="Delete" color="#b91c1c" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
