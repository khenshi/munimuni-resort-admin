"use client";

import { Btn, Table, StatusBadge, Card, StatCard } from "@/components/ui";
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

interface SummarySectionProps {
  subTab: string;
  setSubTab: (value: string) => void;
  setShowPayModal: (value: boolean) => void;
}

export function SummarySection({
  subTab,
  setSubTab,
  setShowPayModal,
}: SummarySectionProps) {
  return (
    <>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 14,
          marginBottom: 14,
        }}
      >
        <StatCard
          label="Revenue Today"
          value="₱31,000"
          sub="Aug 3, 2024"
          accent
        />

        <StatCard label="Revenue This Month" value="₱284,500" sub="Aug 2024" />

        <StatCard
          label="Outstanding Payments"
          value="₱11,600"
          sub="2 pending bookings"
        />
      </div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 14,
          marginBottom: 24,
        }}
      >
        <StatCard
          label="Accommodation Revenue"
          value="₱198,400"
          sub="This month"
        />

        <StatCard label="Extras Revenue" value="₱54,200" sub="This month" />

        <StatCard
          label="Equipment Rental Revenue"
          value="₱31,900"
          sub="This month"
        />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "2fr 1fr",
          gap: 20,
          marginBottom: 20,
        }}
      >
        <Card
          title="Revenue Overview"
          action={
            <div style={{ display: "flex", gap: 6 }}>
              {["Daily", "Weekly", "Monthly"].map((f) => (
                <button
                  key={f}
                  onClick={() => setSubTab(f)}
                  style={{
                    fontSize: 11.5,
                    padding: "3px 10px",
                    borderRadius: 5,
                    border: "1px solid #e5e5e5",
                    background: subTab === f ? "#0a0a0a" : "transparent",
                    color: subTab === f ? "#FFF" : "#737373",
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
                  <stop offset="5%" stopColor="#1470af" stopOpacity={0.2} />

                  <stop offset="95%" stopColor="#1470af" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />

              <XAxis
                dataKey="month"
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

              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#1470af"
                strokeWidth={2}
                fill="url(#revGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Revenue Breakdown">
          <PieChart width={200} height={200} style={{ margin: "0 auto" }}>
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
            {breakdownData.map((d, i) => (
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
                    color: "#142428",
                  }}
                >
                  ₱{d.value.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <Card title="Recent Payments">
          <Table
            headers={["Guest", "Amount", "Method", "Status", "Date"]}
            rows={paymentList
              .slice(0, 4)
              .map((p) => [
                p.guest,
                p.amount,
                <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
                  {p.method}
                </span>,
                <StatusBadge status={p.status} />,
                p.date,
              ])}
          />
        </Card>
        <Card title="Outstanding Balances">
          <Table
            headers={["Guest", "Booking ID", "Balance", "Due Date", "Action"]}
            rows={outstandingBalances.map((o) => [
              o.guest,
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
                {o.bookingId}
              </span>,
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontWeight: 600,
                  color: "#b91c1c",
                }}
              >
                {o.remaining}
              </span>,
              o.dueDate,
              <Btn size="sm" onClick={() => setShowPayModal(true)}>
                Record Payment
              </Btn>,
            ])}
          />
        </Card>
      </div>
    </>
  );
}
