"use client";

import { Btn, Card, StatCard } from "@/components/ui";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { recentActivity, statsChart } from "../data";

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
        <StatCard label="Total Guests" value="1,247" sub="All time" accent />

        <StatCard label="In-House" value="18" sub="Right now" />

        <StatCard label="Arrivals Today" value="3" sub="Scheduled" />

        <StatCard label="Departures Today" value="2" sub="Scheduled" />

        <StatCard label="Returning Guests" value="34%" sub="Last 30 days" />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 20,
          marginBottom: 20,
        }}
      >
        <Card
          title="Recent Guest Activity"
          action={
            <Btn size="sm" variant="ghost">
              View all →
            </Btn>
          }
        >
          {recentActivity.map((a, i) => (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "10px 0",
                borderBottom:
                  i < recentActivity.length - 1 ? "1px solid #f0f0f0" : "none",
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  background: "#f5f5f5",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 14,
                  fontWeight: 600,
                  color: "#0a0a0a",
                  flexShrink: 0,
                }}
              >
                {a.guest
                  .split(" ")
                  .map((w) => w[0])
                  .join("")
                  .slice(0, 2)}
              </div>
              <div style={{ flex: 1 }}>
                <p style={{ margin: 0, fontSize: 13.5, fontWeight: 500 }}>
                  {a.guest}
                </p>
                <p style={{ margin: 0, fontSize: 12, color: "#737373" }}>
                  {a.activity} · {a.bookingId}
                </p>
              </div>
              <span
                style={{
                  fontSize: 11.5,
                  color: "#737373",
                  fontFamily: "var(--font-mono)",
                }}
              >
                {a.datetime.split("·")[1]}
              </span>
            </div>
          ))}
        </Card>
        <Card title="Guest Statistics">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart
              data={statsChart}
              margin={{ top: 4, right: 4, bottom: 0, left: -20 }}
            >
              <XAxis
                dataKey="label"
                tick={{
                  fontSize: 11,
                  fill: "#737373",
                  fontFamily: "var(--font-mono)",
                }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                tick={{
                  fontSize: 11,
                  fill: "#737373",
                  fontFamily: "var(--font-mono)",
                }}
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

              <Bar dataKey="value" fill="#1470af" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
    </>
  );
}
