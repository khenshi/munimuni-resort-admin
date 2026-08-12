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
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(5, 1fr)",
          gap: 14,
          marginBottom: 24,
        }}
      >
        <StatCard label="Currently Rented" value="14" sub="items out" accent />

        <StatCard label="Available" value="29" sub="items ready" />

        <StatCard label="Under Maintenance" value="3" sub="items" />

        <StatCard label="Overdue Returns" value="1" sub="needs attention" />

        <StatCard label="Revenue Today" value="₱4,200" sub="Aug 3, 2024" />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 20,
          marginBottom: 20,
        }}
      >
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
                tick={{ fontSize: 10, fill: "#737373" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `₱${(v / 1000).toFixed(0)}k`}
              />

              <YAxis
                type="category"
                dataKey="name"
                tick={{
                  fontSize: 10,
                  fill: "#737373",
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
                  border: "1px solid #e5e5e5",
                  borderRadius: 7,
                }}
              />

              <Bar dataKey="revenue" fill="#1470af" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </>
  );
}
