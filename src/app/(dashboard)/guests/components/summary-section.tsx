"use client";

import { Button, Card, MetricCard } from "@/components/ui";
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
      <div className="grid grid-cols-5 gap-3.5 mb-6">
        <MetricCard
          label="Total Guests"
          value="1,247"
          description="All time"
          variant="accent"
        />

        <MetricCard label="In-House" value="18" description="Right now" />

        <MetricCard label="Arrivals Today" value="3" description="Scheduled" />

        <MetricCard
          label="Departures Today"
          value="2"
          description="Scheduled"
        />

        <MetricCard
          label="Returning Guests"
          value="34%"
          description="Last 30 days"
        />
      </div>
      <div className="grid grid-cols-2 gap-5 mb-5">
        <Card
          title="Recent Guest Activity"
          action={
            <Button size="sm" variant="ghost">
              View all →
            </Button>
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
              <div className="w-9 h-9 rounded-full bg-background flex items-center justify-center text-sm font-semibold text-foreground shrink-0">
                {a.guest
                  .split(" ")
                  .map((w) => w[0])
                  .join("")
                  .slice(0, 2)}
              </div>
              <div className="flex-1">
                <p className="m-0 text-[13.5px] font-medium">{a.guest}</p>
                <p className="m-0 text-xs text-muted-foreground">
                  {a.activity} · {a.bookingId}
                </p>
              </div>
              <span className="text-[11.5px] text-muted-foreground font-mono">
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
