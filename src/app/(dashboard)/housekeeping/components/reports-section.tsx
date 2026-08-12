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
      <div className="grid [grid-template-columns:1fr_1fr] [gap:20px]">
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
              />

              <Bar
                dataKey="pending"
                name="Pending"
                fill="var(--color-border-soft)"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
          <div className="[margin-top:24px]">
            <FormRow label="Export Format">
              <div className="flex [gap:10px]">
                {["PDF", "Excel", "CSV"].map((f) => (
                  <label
                    key={f}
                    className="flex items-center [gap:6px] [font-size:13.5px] cursor-pointer"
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
