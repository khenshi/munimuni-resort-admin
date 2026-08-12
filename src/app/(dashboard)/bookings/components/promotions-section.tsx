"use client";

import { Button, Table, Card, Tabs } from "@/components/ui";
import { promotions } from "../data";

export function PromotionsSection() {
  return (
    <>
      <Tabs
        tabs={["Coupon Codes", "Long Stay Discounts", "Last Minute Rates"]}
        active="Coupon Codes"
        onChange={() => {}}
      />

      <div className="flex justify-end mb-4">
        <Button>+ Create Coupon</Button>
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
            <span className="font-mono text-xs bg-border-soft px-2 py-0.5 rounded">
              {p.code}
            </span>,
            p.type,
            p.discount,
            p.expires,
            p.limit,
            p.used,
            <div className="flex gap-2.5">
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
