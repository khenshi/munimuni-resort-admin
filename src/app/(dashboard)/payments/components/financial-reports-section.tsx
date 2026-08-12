"use client";

import { Button, Card, Input, Select } from "@/components/ui";
import {
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { paymentMethodData, COLORS } from "../data";

export function FinancialReportsSection() {
  return (
    <>
      <div className="flex gap-3 mb-6 flex-wrap">
        <Select
          options={[
            "Daily",
            "Weekly",
            "Monthly",
            "Yearly",
            "Custom Date Range",
          ]}
        />

        <Input type="date" className="max-w-40" />
        <Input type="date" className="max-w-40" />
        <Button variant="secondary">Apply Filter</Button>
        <Button>Generate Report</Button>
      </div>
      <div className="grid grid-cols-2 gap-5">
        <Card title="Revenue by Accommodation">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart
              data={[
                { name: "Cottage A", rev: 32500 },
                { name: "Beach Villa", rev: 84000 },
                { name: "Deluxe Rm", rev: 19200 },
                { name: "Tent", rev: 8400 },
              ]}
              margin={{ top: 4, right: 4, bottom: 0, left: -10 }}
            >
              <XAxis
                dataKey="name"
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

              <Bar
                dataKey="rev"
                fill="var(--color-foreground)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Payment Method Breakdown">
          <PieChart width={200} height={200} className="mx-auto">
            <Pie
              data={paymentMethodData}
              cx={100}
              cy={90}
              outerRadius={80}
              paddingAngle={3}
              dataKey="value"
            >
              {paymentMethodData.map((_, i) => (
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
            {paymentMethodData.map((d, i) => (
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
                <span className="font-mono font-semibold">
                  ₱{d.value.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </>
  );
}
