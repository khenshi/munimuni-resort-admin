"use client";

import { Btn, Table, StatusBadge, Card, StatCard } from "@/components/ui";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
} from "recharts";
import {
  inventoryList,
  recentActivity,
  stockOverview,
  categoryChart,
} from "../data";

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
        <StatCard label="Total Items" value="58" sub="distinct items" />

        <StatCard
          label="Low Stock Items"
          value="4"
          sub="needs restocking"
          accent
        />

        <StatCard label="Out of Stock" value="1" sub="urgent" />

        <StatCard label="Items Under Reorder" value="6" sub="purchase orders" />

        <StatCard label="Inventory Value" value="₱142,800" sub="Total value" />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 20,
          marginBottom: 20,
        }}
      >
        <Card title="Stock Overview">
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <PieChart width={160} height={160}>
              <Pie
                data={stockOverview}
                cx={75}
                cy={75}
                outerRadius={65}
                paddingAngle={3}
                dataKey="value"
              >
                {stockOverview.map((d, i) => (
                  <Cell key={i} fill={d.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  fontFamily: "var(--font-body)",
                  fontSize: 12,
                  border: "1px solid #e5e5e5",
                  borderRadius: 7,
                }}
              />
            </PieChart>
            <div style={{ flex: 1 }}>
              {stockOverview.map((d) => (
                <div
                  key={d.name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    marginBottom: 10,
                  }}
                >
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 2,
                      background: d.color,
                      flexShrink: 0,
                    }}
                  />

                  <span style={{ flex: 1, fontSize: 13, color: "#3d3d3d" }}>
                    {d.name}
                  </span>
                  <span
                    style={{
                      fontFamily: "var(--font-mono)",
                      fontWeight: 600,
                      fontSize: 16,
                    }}
                  >
                    {d.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Card>

        <Card title="Inventory by Category">
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={categoryChart} margin={{ left: -10 }}>
              <XAxis
                dataKey="cat"
                tick={{
                  fontSize: 9,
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

              <Bar dataKey="items" fill="#0a0a0a" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <Card
          title="Low Stock Alert"
          action={
            <Btn size="sm" variant="ghost">
              View All →
            </Btn>
          }
        >
          <Table
            headers={["Item", "Current", "Min.", "Status", "Action"]}
            rows={inventoryList
              .filter((i) => i.status !== "In Stock")
              .map((i) => [
                i.name,
                <span
                  style={{
                    fontFamily: "var(--font-mono)",
                    color: "#b91c1c",
                    fontWeight: 600,
                  }}
                >
                  {i.qty}
                </span>,
                i.minStock.toString(),
                <StatusBadge status={i.status} />,
                <Btn size="sm" variant="secondary">
                  Restock
                </Btn>,
              ])}
          />
        </Card>
        <Card title="Recent Activity">
          <Table
            headers={["Item", "Activity", "Qty", "Date", "By"]}
            rows={recentActivity.map((a) => [
              a.item,
              <span
                style={{
                  fontFamily: "var(--font-mono)",
                  fontSize: 11,
                  padding: "2px 8px",
                  borderRadius: 4,
                  background: a.activity === "Stock In" ? "#f0f0f0" : "#fef2f2",
                  color: a.activity === "Stock In" ? "#171717" : "#b91c1c",
                }}
              >
                {a.activity}
              </span>,
              a.qty.toString(),
              a.date,
              a.by,
            ])}
          />
        </Card>
      </div>
    </>
  );
}
