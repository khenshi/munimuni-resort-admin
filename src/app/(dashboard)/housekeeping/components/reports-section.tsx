"use client";

import { Button, Table, Card, Field } from "@/components/ui";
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
      <div className="grid grid-cols-2 gap-5">
        <div>
          <div className="my-[18px] mt-7 flex items-center gap-3">
            <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
              Cleaning Performance
            </h3>
            <div className="h-px flex-1 bg-border" />
          </div>
          <Table
            headers={["Metric", "Value"]}
            rows={[
              ["Rooms Cleaned Today", "5"],
              ["Average Cleaning Time", "42 min"],
              ["Completed Tasks", "5"],
              ["Pending Tasks", "2"],
            ]}
          />

          <div className="my-[18px] mt-7 flex items-center gap-3">
            <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
              Room Status Report
            </h3>
            <div className="h-px flex-1 bg-border" />
          </div>
          <Table
            headers={["Status", "Count"]}
            rows={[
              ["Available", "3"],
              ["Occupied", "3"],
              ["Cleaning", "1"],
              ["Maintenance", "1"],
            ]}
          />

          <div className="my-[18px] mt-7 flex items-center gap-3">
            <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
              Maintenance Report
            </h3>
            <div className="h-px flex-1 bg-border" />
          </div>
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
          <div className="my-[18px] mt-7 flex items-center gap-3">
            <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
              Housekeeping Activity — This Week
            </h3>
            <div className="h-px flex-1 bg-border" />
          </div>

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
          <div className="mt-6">
            <Field label="Export Format">
              <div className="flex gap-2.5">
                {["PDF", "Excel", "CSV"].map((f) => (
                  <label
                    key={f}
                    className="flex items-center gap-1.5 text-[13.5px] cursor-pointer"
                  >
                    <input type="radio" name="format" value={f} /> {f}
                  </label>
                ))}
              </div>
            </Field>
            <Button>Generate Report</Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
