"use client";

import { Btn, Table, Card, SectionDivider, FormRow } from "@/components/ui";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { perfData } from "../data";

export function ReportsSection() {
  return (
    <Card title="Housekeeping Reports">
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
        <div>
          <SectionDivider label="Cleaning Performance" />
          <Table
            headers={["Metric", "Value"]}
            rows={[
              ["Rooms Cleaned Today", "5"],
              ["Average Cleaning Time", "42 min"],
              ["Completed Tasks", "5"],
              ["Pending Tasks", "2"],
            ]}
          />

          <SectionDivider label="Room Status Report" />
          <Table
            headers={["Status", "Count"]}
            rows={[
              ["Available", "3"],
              ["Occupied", "3"],
              ["Cleaning", "1"],
              ["Maintenance", "1"],
            ]}
          />

          <SectionDivider label="Maintenance Report" />
          <Table
            headers={["Metric", "Value"]}
            rows={[
              ["Open Requests", "2"],
              ["Completed Requests", "1"],
              ["Avg. Resolution Time", "1.5 days"],
            ]}
          />
        </div>
        <div>
          <SectionDivider label="Housekeeping Activity — This Week" />

          <ResponsiveContainer width="100%" height={220}>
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
              />

              <Bar
                dataKey="pending"
                name="Pending"
                fill="#f0f0f0"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
          <div style={{ marginTop: 24 }}>
            <FormRow label="Export Format">
              <div style={{ display: "flex", gap: 10 }}>
                {["PDF", "Excel", "CSV"].map((f) => (
                  <label
                    key={f}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 13.5,
                      cursor: "pointer",
                    }}
                  >
                    <input type="radio" name="format" value={f} /> {f}
                  </label>
                ))}
              </div>
            </FormRow>
            <Btn>Generate Report</Btn>
          </div>
        </div>
      </div>
    </Card>
  );
}
