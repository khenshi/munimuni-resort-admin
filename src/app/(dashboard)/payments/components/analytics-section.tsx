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
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 20,
          marginBottom: 20,
        }}
      >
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
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />

              <XAxis
                dataKey="month"
                tick={{
                  fontSize: 10,
                  fill: "#737373",
                  fontFamily: "var(--font-mono)",
                }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                tick={{ fontSize: 10, fill: "#737373" }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) => `${v}%`}
              />

              <Tooltip
                contentStyle={{
                  fontFamily: "var(--font-body)",
                  fontSize: 12,
                  border: "1px solid #e5e5e5",
                  borderRadius: 7,
                }}
              />

              <Area
                type="monotone"
                dataKey="occ"
                stroke="#1470af"
                strokeWidth={2}
                fill="#e8f2f9"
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
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />

              <XAxis
                dataKey="m"
                tick={{
                  fontSize: 10,
                  fill: "#737373",
                  fontFamily: "var(--font-mono)",
                }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                tick={{ fontSize: 10, fill: "#737373" }}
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

              <Bar dataKey="bk" fill="#1470af" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </>
  );
}
