"use client";

import { Table, Badge, Card, MetricCard } from "@/components/ui";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { cleaningTasks, roomStatusList, perfData } from "../data";
import { statusTone } from "../status";

export function SummarySection() {
  return (
    <>
      <div className="grid grid-cols-5 gap-3.5 mb-6">
        <MetricCard label="Rooms Ready" value="3" description="Available now" />

        <MetricCard
          label="Being Cleaned"
          value="1"
          description="In progress"
          variant="accent"
        />

        <MetricCard
          label="Pending Cleaning"
          value="2"
          description="Awaiting staff"
        />

        <MetricCard
          label="Under Maintenance"
          value="1"
          description="Glamping Tent 1"
        />

        <MetricCard label="Tasks Today" value="7" description="5 completed" />
      </div>

      <div className="grid grid-cols-2 gap-5 mb-5">
        <Card title="Today's Housekeeping Schedule">
          <Table
            headers={["Accommodation", "Staff", "Task", "Priority", "Status"]}
            rows={cleaningTasks.map((t) => [
              t.accommodation,
              t.staff,
              t.type,
              <span
                style={{
                  fontSize: 12,
                  fontWeight: 500,
                  color:
                    t.priority === "Urgent"
                      ? "var(--color-destructive)"
                      : t.priority === "High"
                        ? "var(--color-foreground-muted)"
                        : "var(--color-muted-foreground)",
                }}
              >
                {t.priority}
              </span>,
              <Badge tone={statusTone(t.status)}>{t.status}</Badge>,
            ])}
          />
        </Card>

        <Card title="Housekeeping Performance">
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={perfData} margin={{ left: -15 }}>
              <XAxis
                dataKey="label"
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
                dataKey="completed"
                name="Completed"
                fill="var(--color-status-neutral)"
                radius={[4, 4, 0, 0]}
                stackId="a"
              />

              <Bar
                dataKey="pending"
                name="Pending"
                fill="var(--color-border)"
                radius={[4, 4, 0, 0]}
                stackId="a"
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card title="Accommodation Status Overview">
        <div className="grid grid-cols-5 gap-2.5">
          {["Available", "Occupied", "Reserved", "Cleaning", "Maintenance"].map(
            (s) => {
              const count = roomStatusList.filter((r) => r.status === s).length;
              const colors: Record<string, string> = {
                Available: "var(--color-status-neutral)",
                Occupied: "var(--color-primary)",
                Reserved: "var(--color-foreground-muted)",
                Cleaning: "var(--color-muted-foreground)",
                Maintenance: "var(--color-destructive)",
              };
              return (
                <div
                  key={s}
                  className="bg-background rounded-[10px] px-3 py-4 text-center border border-border"
                >
                  <div
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: colors[s],
                      margin: "0 auto 8px",
                    }}
                  />

                  <p
                    style={{
                      margin: 0,
                      fontSize: 28,
                      fontWeight: 700,
                      color: colors[s],
                      lineHeight: 1,
                    }}
                  >
                    {count}
                  </p>
                  <p className="mt-1.5 mb-0 text-[11px] text-muted-foreground font-medium">
                    {s}
                  </p>
                </div>
              );
            },
          )}
        </div>
      </Card>
    </>
  );
}
