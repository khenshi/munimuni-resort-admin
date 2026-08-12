"use client";

import { Table, Card, SectionDivider } from "@/components/ui";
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
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <div>
          <SectionDivider label="Rental Revenue" />
          <Table
            headers={["Period", "Revenue"]}
            rows={[
              ["Daily (Today)", "₱4,200"],
              ["Weekly", "₱28,400"],
              ["Monthly (Aug)", "₱31,900"],
            ]}
          />

          <SectionDivider label="Inventory Summary" />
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
          <SectionDivider label="Most Rented Equipment" />

          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={revenueChart}>
              <XAxis
                dataKey="name"
                tick={{
                  fontSize: 9,
                  fill: "#737373",
                  fontFamily: "var(--font-mono)",
                }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                tick={{ fontSize: 9, fill: "#737373" }}
                axisLine={false}
                tickLine={false}
              />

              <Tooltip
                contentStyle={{
                  fontFamily: "var(--font-body)",
                  fontSize: 12,
                  border: "1px solid #e5e5e5",
                  borderRadius: 7,
                }}
              />

              <Bar dataKey="revenue" fill="#0a0a0a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </Card>
  );
}
