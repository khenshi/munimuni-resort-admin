"use client";

import { Table, StatusBadge, Card, StatCard } from "@/components/ui";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { cleaningTasks, roomStatusList, perfData } from "../data";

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
        <StatCard label="Rooms Ready" value="3" sub="Available now" />

        <StatCard label="Being Cleaned" value="1" sub="In progress" accent />

        <StatCard label="Pending Cleaning" value="2" sub="Awaiting staff" />

        <StatCard label="Under Maintenance" value="1" sub="Glamping Tent 1" />

        <StatCard label="Tasks Today" value="7" sub="5 completed" />
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 20,
          marginBottom: 20,
        }}
      >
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
                      ? "#b91c1c"
                      : t.priority === "High"
                        ? "#525252"
                        : "#737373",
                }}
              >
                {t.priority}
              </span>,
              <StatusBadge status={t.status} />,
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

              <Bar
                dataKey="completed"
                name="Completed"
                fill="#171717"
                radius={[4, 4, 0, 0]}
                stackId="a"
              />

              <Bar
                dataKey="pending"
                name="Pending"
                fill="#e5e5e5"
                radius={[4, 4, 0, 0]}
                stackId="a"
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card title="Accommodation Status Overview">
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(5, 1fr)",
            gap: 10,
          }}
        >
          {["Available", "Occupied", "Reserved", "Cleaning", "Maintenance"].map(
            (s) => {
              const count = roomStatusList.filter((r) => r.status === s).length;
              const colors: Record<string, string> = {
                Available: "#171717",
                Occupied: "#1470af",
                Reserved: "#525252",
                Cleaning: "#737373",
                Maintenance: "#b91c1c",
              };
              return (
                <div
                  key={s}
                  style={{
                    background: "var(--bg)",
                    borderRadius: 10,
                    padding: "16px 12px",
                    textAlign: "center",
                    border: "1px solid var(--border)",
                  }}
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
                  <p
                    style={{
                      margin: "6px 0 0",
                      fontSize: 11,
                      color: "#737373",
                      fontWeight: 500,
                    }}
                  >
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
