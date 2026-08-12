"use client";

import { Table, Badge, Card, MetricCard, Button } from "@/components/ui";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { recentRentals, revenueChart } from "../data";
import { statusTone } from "../status";

export function SummarySection() {
  return (
    <>
      <div className="grid grid-cols-5 gap-3.5 mb-6">
        <MetricCard
          label="Currently Rented"
          value="14"
          description="items out"
          variant="accent"
        />

        <MetricCard label="Available" value="29" description="items ready" />

        <MetricCard label="Under Maintenance" value="3" description="items" />

        <MetricCard
          label="Overdue Returns"
          value="1"
          description="needs attention"
        />

        <MetricCard
          label="Revenue Today"
          value="₱4,200"
          description="Aug 3, 2024"
        />
      </div>
      <div className="grid grid-cols-2 gap-5 mb-5">
        <Card title="Recent Rentals">
          <Table
            headers={["Guest", "Equipment", "Return Due", "Status", "Action"]}
            rows={recentRentals.map((r) => [
              r.guest,
              r.equipment,
              r.returnDue,
              <Badge tone={statusTone(r.status)}>{r.status}</Badge>,
              <Button variant="link">View Rental</Button>,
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
