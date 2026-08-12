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

      <div className="flex justify-end [margin-bottom:16px]">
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
            <span className="font-mono [font-size:12px] bg-border-soft [padding:2px_8px] [border-radius:4px]">
              {p.code}
            </span>,
            p.type,
            p.discount,
            p.expires,
            p.limit,
            p.used,
            <div className="flex [gap:10px]">
              <ActionBtn label="Edit" />
              <ActionBtn label="Delete" tone="destructive" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
