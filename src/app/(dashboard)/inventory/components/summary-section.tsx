"use client";

import { Button, Table, Badge, Card, MetricCard } from "@/components/ui";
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
import { statusTone } from "../status";

export function SummarySection() {
  return (
    <>
      <div className="grid grid-cols-5 gap-3.5 mb-6">
        <MetricCard
          label="Total Items"
          value="58"
          description="distinct items"
        />

        <MetricCard
          label="Low Stock Items"
          value="4"
          description="needs restocking"
          variant="accent"
        />

        <MetricCard label="Out of Stock" value="1" description="urgent" />

        <MetricCard
          label="Items Under Reorder"
          value="6"
          description="purchase orders"
        />

        <MetricCard
          label="Inventory Value"
          value="₱142,800"
          description="Total value"
        />
      </div>

      <div className="grid grid-cols-2 gap-5 mb-5">
        <Card title="Stock Overview">
          <div className="flex items-center gap-5">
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
                <div key={d.name} className="flex items-center gap-2.5 mb-2.5">
                  <span
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: 2,
                      background: d.color,
                      flexShrink: 0,
                    }}
                  />

                  <span className="flex-1 text-[13px] text-foreground-soft">
                    {d.name}
                  </span>
                  <span className="font-mono font-semibold text-base">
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

      <div className="grid grid-cols-2 gap-5">
        <Card
          title="Low Stock Alert"
          action={
            <Button size="sm" variant="ghost">
              View All →
            </Button>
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
                <Badge tone={statusTone(i.status)}>{i.status}</Badge>,
                <Button size="sm" variant="secondary">
                  Restock
                </Button>,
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
