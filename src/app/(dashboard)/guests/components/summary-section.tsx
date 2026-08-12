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
      <div className="grid [grid-template-columns:repeat(5,_1fr)] [gap:14px] [margin-bottom:24px]">
        <StatCard label="Total Guests" value="1,247" sub="All time" accent />

        <StatCard label="In-House" value="18" sub="Right now" />

        <StatCard label="Arrivals Today" value="3" sub="Scheduled" />

        <StatCard label="Departures Today" value="2" sub="Scheduled" />

        <StatCard label="Returning Guests" value="34%" sub="Last 30 days" />
      </div>
      <div className="grid [grid-template-columns:1fr_1fr] [gap:20px] [margin-bottom:20px]">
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
                  i < recentActivity.length - 1
                    ? "1px solid var(--color-border-soft)"
                    : "none",
              }}
            >
              <div className="[width:36px] [height:36px] rounded-full bg-background flex items-center justify-center [font-size:14px] font-semibold text-foreground shrink-0">
                {a.guest
                  .split(" ")
                  .map((w) => w[0])
                  .join("")
                  .slice(0, 2)}
              </div>
              <div className="flex-1">
                <p className="[margin:0px] [font-size:13.5px] font-medium">
                  {a.guest}
                </p>
                <p className="[margin:0px] [font-size:12px] text-muted-foreground">
                  {a.activity} · {a.bookingId}
                </p>
              </div>
              <span className="[font-size:11.5px] text-muted-foreground font-mono">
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
                  fill: "var(--color-muted-foreground)",
                  fontFamily: "var(--font-mono)",
                }}
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                tick={{
                  fontSize: 11,
                  fill: "var(--color-muted-foreground)",
                  fontFamily: "var(--font-mono)",
                }}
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
                dataKey="value"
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
