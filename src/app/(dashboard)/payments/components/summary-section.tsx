"use client";

import { Button, Table, Badge, Card, MetricCard } from "@/components/ui";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from "recharts";
import {
  revenueData,
  breakdownData,
  COLORS,
  paymentList,
  outstandingBalances,
} from "../data";
import { statusTone } from "../status";

interface SummarySectionProps {
  subTab: string;
  setSubTab: (value: string) => void;
  setShowPayDialog: (value: boolean) => void;
}

export function SummarySection({
  subTab,
  setSubTab,
  setShowPayDialog,
}: SummarySectionProps) {
  return (
    <>
      <div className="grid grid-cols-3 gap-3.5 mb-3.5">
        <MetricCard
          label="Revenue Today"
          value="₱31,000"
          description="Aug 3, 2024"
          variant="accent"
        />

        <MetricCard
          label="Revenue This Month"
          value="₱284,500"
          description="Aug 2024"
        />

        <MetricCard
          label="Outstanding Payments"
          value="₱11,600"
          description="2 pending bookings"
        />
      </div>
      <div className="grid grid-cols-3 gap-3.5 mb-6">
        <MetricCard
          label="Accommodation Revenue"
          value="₱198,400"
          description="This month"
        />

        <MetricCard
          label="Extras Revenue"
          value="₱54,200"
          description="This month"
        />

        <MetricCard
          label="Equipment Rental Revenue"
          value="₱31,900"
          description="This month"
        />
      </div>

      <div className="grid grid-cols-[2fr_1fr] gap-5 mb-5">
        <Card
          title="Revenue Overview"
          action={
            <div className="flex gap-1.5">
              {["Daily", "Weekly", "Monthly"].map((f) => (
                <button
                  key={f}
                  onClick={() => setSubTab(f)}
                  style={{
                    fontSize: 11.5,
                    padding: "3px 10px",
                    borderRadius: 5,
                    border: "1px solid var(--color-border)",
                    background:
                      subTab === f ? "var(--color-foreground)" : "transparent",
                    color:
                      subTab === f
                        ? "var(--color-surface)"
                        : "var(--color-muted-foreground)",
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
          }
        >
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart
              data={revenueData}
              margin={{ top: 4, right: 4, bottom: 0, left: 0 }}
            >
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor="var(--color-primary)"
                    stopOpacity={0.2}
                  />

                  <stop
                    offset="95%"
                    stopColor="var(--color-primary)"
                    stopOpacity={0}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="var(--color-border-soft)"
              />

              <XAxis
                dataKey="month"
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
                tickFormatter={(v) => `₱${(v / 1000).toFixed(0)}k`}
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

              <Area
                type="monotone"
                dataKey="revenue"
                stroke="var(--color-primary)"
                strokeWidth={2}
                fill="url(#revGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Revenue Breakdown">
          <PieChart width={200} height={200} className="mx-auto">
            <Pie
              data={breakdownData}
              cx={100}
              cy={90}
              innerRadius={50}
              outerRadius={80}
              paddingAngle={3}
              dataKey="value"
            >
              {breakdownData.map((_, i) => (
                <Cell key={i} fill={COLORS[i]} />
              ))}
            </Pie>
            <Tooltip
              formatter={(v) => [`₱${Number(v).toLocaleString()}`, ""]}
              contentStyle={{
                fontFamily: "var(--font-body)",
                fontSize: 12,
                border: "1px solid var(--color-border)",
                borderRadius: 7,
              }}
            />
          </PieChart>
          <div className="flex flex-col gap-1.5 mt-2">
            {breakdownData.map((d, i) => (
              <div key={i} className="flex items-center gap-2 text-xs">
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 2,
                    background: COLORS[i],
                    flexShrink: 0,
                  }}
                />

                <span className="flex-1 text-muted-foreground">{d.name}</span>
                <span className="font-mono font-semibold text-foreground">
                  ₱{d.value.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-2 gap-5">
        <Card title="Recent Payments">
          <Table
            headers={["Guest", "Amount", "Method", "Status", "Date"]}
            rows={paymentList
              .slice(0, 4)
              .map((p) => [
                p.guest,
                p.amount,
                <span className="font-mono text-xs">{p.method}</span>,
                <Badge tone={statusTone(p.status)}>{p.status}</Badge>,
                p.date,
              ])}
          />
        </Card>
        <Card title="Outstanding Balances">
          <Table
            headers={["Guest", "Booking ID", "Balance", "Due Date", "Action"]}
            rows={outstandingBalances.map((o) => [
              o.guest,
              <span className="font-mono text-xs">{o.bookingId}</span>,
              <span className="font-mono font-semibold text-destructive">
                {o.remaining}
              </span>,
              o.dueDate,
              <Button size="sm" onClick={() => setShowPayDialog(true)}>
                Record Payment
              </Button>,
            ])}
          />
        </Card>
      </div>
    </>
  );
}
