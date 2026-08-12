"use client";

import { Btn, Card, Input, Select } from "@/components/ui";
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
      <div
        style={{
          display: "flex",
          gap: 12,
          marginBottom: 24,
          flexWrap: "wrap",
        }}
      >
        <Select
          options={[
            "Daily",
            "Weekly",
            "Monthly",
            "Yearly",
            "Custom Date Range",
          ]}
        />

        <Input type="date" style={{ maxWidth: 160 }} />
        <Input type="date" style={{ maxWidth: 160 }} />
        <Btn variant="secondary">Apply Filter</Btn>
        <Btn>Generate Report</Btn>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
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
                tickFormatter={(v) => `₱${(v / 1000).toFixed(0)}k`}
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

              <Bar dataKey="rev" fill="#0a0a0a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Payment Method Breakdown">
          <PieChart width={200} height={200} style={{ margin: "0 auto" }}>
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
                border: "1px solid #e5e5e5",
                borderRadius: 7,
              }}
            />
          </PieChart>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              marginTop: 8,
            }}
          >
            {paymentMethodData.map((d, i) => (
              <div
                key={i}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 12,
                }}
              >
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 2,
                    background: COLORS[i],
                    flexShrink: 0,
                  }}
                />

                <span style={{ flex: 1, color: "#737373" }}>{d.name}</span>
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    fontWeight: 600,
                  }}
                >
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
