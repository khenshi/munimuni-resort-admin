"use client";

import { Card, TabBar } from "@/components/ui";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
} from "recharts";
import { revenueData } from "../data";

export function AnalyticsSection() {
  return (
    <>
      <div className="grid [grid-template-columns:1fr_1fr] [gap:20px] [margin-bottom:20px]">
        <Card title="Occupancy Analytics">
          <TabBar
            tabs={["Daily", "Weekly", "Monthly"]}
            active="Monthly"
            onChange={() => {}}
          />

          <ResponsiveContainer width="100%" height={180}>
            <AreaChart
              data={revenueData.map((d) => ({
                ...d,
                occ: Math.round(Math.random() * 30 + 60),
              }))}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--color-border-soft)"
              />

              <XAxis
                dataKey="month"
                tick={{
                  fontSize: 10,
                  fill: "var(--color-muted-foreground)",
                  fontFamily: "var(--font-mono)",
                }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
              />

              <Tooltip
                contentStyle={{
                  fontFamily: "var(--font-body)",
                  fontSize: 12,
                  border: "1px solid var(--color-border)",
                  borderRadius: 7,
                }}
              />

              <Area
                type="monotone"
                dataKey="occ"
                stroke="var(--color-primary)"
                strokeWidth={2}
                fill="var(--color-primary-soft)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Booking Trends">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart
              data={[
                { m: "Mar", bk: 38 },
                { m: "Apr", bk: 52 },
                { m: "May", bk: 61 },
                { m: "Jun", bk: 84 },
                { m: "Jul", bk: 74 },
                { m: "Aug", bk: 67 },
              ]}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--color-border-soft)"
              />

              <XAxis
                dataKey="m"
                tick={{
                  fontSize: 10,
                  fill: "var(--color-muted-foreground)",
                  fontFamily: "var(--font-mono)",
                }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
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
                dataKey="bk"
                fill="var(--color-primary)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </>
  );
}
