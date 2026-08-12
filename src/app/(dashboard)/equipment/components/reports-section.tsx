"use client";

import { Table, Card } from "@/components/ui";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { revenueChart } from "../data";

export function ReportsSection() {
  return (
    <Card title="Equipment Reports">
      <div className="grid grid-cols-2 gap-5">
        <div>
          <div className="my-[18px] mt-7 flex items-center gap-3">
            <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
              Rental Revenue
            </h3>
            <div className="h-px flex-1 bg-border" />
          </div>
          <Table
            headers={["Period", "Revenue"]}
            rows={[
              ["Daily (Today)", "₱4,200"],
              ["Weekly", "₱28,400"],
              ["Monthly (Aug)", "₱31,900"],
            ]}
          />

          <div className="my-[18px] mt-7 flex items-center gap-3">
            <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
              Inventory Summary
            </h3>
            <div className="h-px flex-1 bg-border" />
          </div>
          <Table
            headers={["Status", "Count"]}
            rows={[
              ["Total Equipment", "49"],
              ["Available", "29"],
              ["Rented", "14"],
              ["Under Maintenance", "3"],
              ["Lost", "0"],
            ]}
          />
        </div>
        <div>
          <div className="my-[18px] mt-7 flex items-center gap-3">
            <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
              Most Rented Equipment
            </h3>
            <div className="h-px flex-1 bg-border" />
          </div>

          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={revenueChart}>
              <XAxis
                dataKey="name"
                tick={{
                  fontSize: 9,
                  fill: "var(--color-muted-foreground)",
                  fontFamily: "var(--font-mono)",
                }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                tick={{ fontSize: 9, fill: "var(--color-muted-foreground)" }}
                axisLine={false}
                tickLine={false}
              />

              <Tooltip
                contentStyle={{
                  fontFamily: "var(--font-body)",
                  fontSize: 12,
                  border: "1px solid var(--color-border)",
                  borderRadius: 7,
                }}
              />

              <Bar
                dataKey="revenue"
                fill="var(--color-foreground)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Card>
  );
}
