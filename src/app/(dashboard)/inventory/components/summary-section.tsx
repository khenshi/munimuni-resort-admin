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
      <div className="grid [grid-template-columns:repeat(5,_1fr)] [gap:14px] [margin-bottom:24px]">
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

      <div className="grid [grid-template-columns:1fr_1fr] [gap:20px] [margin-bottom:20px]">
        <Card title="Stock Overview">
          <div className="flex items-center [gap:20px]">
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
                  border: "1px solid var(--color-border)",
                  borderRadius: 7,
                }}
              />
            </PieChart>
            <div className="flex-1">
              {stockOverview.map((d) => (
                <div
                  key={d.name}
                  className="flex items-center [gap:10px] [margin-bottom:10px]"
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

                  <span className="flex-1 [font-size:13px] text-foreground-soft">
                    {d.name}
                  </span>
                  <span className="font-mono font-semibold [font-size:16px]">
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
                dataKey="items"
                fill="var(--color-foreground)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid [grid-template-columns:1fr_1fr] [gap:20px]">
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
                <span className="font-mono text-destructive font-semibold">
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
                  background:
                    a.activity === "Stock In"
                      ? "var(--color-border-soft)"
                      : "var(--color-destructive-soft)",
                  color:
                    a.activity === "Stock In"
                      ? "var(--color-status-neutral)"
                      : "var(--color-destructive)",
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
