"use client";

import { Table, StatusBadge, Card, ActionBtn, StatCard } from "@/components/ui";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { recentRentals, revenueChart } from "../data";

export function SummarySection() {
  return (
    <>
      <div className="grid [grid-template-columns:repeat(5,_1fr)] [gap:14px] [margin-bottom:24px]">
        <StatCard label="Currently Rented" value="14" sub="items out" accent />

        <StatCard label="Available" value="29" sub="items ready" />

        <StatCard label="Under Maintenance" value="3" sub="items" />

        <StatCard label="Overdue Returns" value="1" sub="needs attention" />

        <StatCard label="Revenue Today" value="₱4,200" sub="Aug 3, 2024" />
      </div>
      <div className="grid [grid-template-columns:1fr_1fr] [gap:20px] [margin-bottom:20px]">
        <Card title="Recent Rentals">
          <Table
            headers={["Guest", "Equipment", "Return Due", "Status", "Action"]}
            rows={recentRentals.map((r) => [
              r.guest,
              r.equipment,
              r.returnDue,
              <StatusBadge status={r.status} />,
              <ActionBtn label="View Rental" />,
            ])}
          />
        </Card>
        <Card title="Revenue by Equipment">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart
              data={revenueChart}
              layout="vertical"
              margin={{ left: 20, right: 20 }}
            >
              <XAxis
                type="number"
                tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₱${(v / 1000).toFixed(0)}k`}
              />

              <YAxis
                type="category"
                dataKey="name"
                tick={{
                  fontSize: 10,
                  fill: "var(--color-muted-foreground)",
                  fontFamily: "var(--font-mono)",
                }}
                axisLine={false}
                tickLine={false}
                width={80}
              />

              <Tooltip
                formatter={(v) => [`₱${Number(v).toLocaleString()}`, "Revenue"]}
                contentStyle={{
                  fontFamily: "var(--font-body)",
                  fontSize: 12,
                  border: "1px solid var(--color-border)",
                  borderRadius: 7,
                }}
              />

              <Bar
                dataKey="revenue"
                fill="var(--color-primary)"
                radius={[0, 4, 4, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </>
  );
}
