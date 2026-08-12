"use client";

import { Table, Badge, Card, MetricCard, Button } from "@/components/ui";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { todaySchedule, deptChart } from "../data";
import { statusTone } from "../status";

export function SummarySection() {
  return (
    <>
      <div className="grid grid-cols-5 gap-3.5 mb-6">
        <MetricCard
          label="Total Employees"
          value="20"
          description="Active staff"
          variant="accent"
        />

        <MetricCard label="On Duty Today" value="17" description="Scheduled" />

        <MetricCard label="On Leave" value="2" description="Approved" />

        <MetricCard
          label="Attendance Today"
          value="16/17"
          description="1 absent"
        />

        <MetricCard
          label="Payroll (Month)"
          value="₱186,400"
          description="Aug 2024"
        />
      </div>

      <div className="grid grid-cols-2 gap-5 mb-5">
        <Card title="Today's Schedule">
          <Table
            headers={[
              "Employee",
              "Department",
              "Shift",
              "Time In",
              "Time Out",
              "Status",
            ]}
            rows={todaySchedule.map((s) => [
              <span className="font-medium">{s.employee}</span>,
              s.dept,
              s.shift,
              <span className="font-mono text-xs">{s.timeIn}</span>,
              <span className="font-mono text-xs">{s.timeOut}</span>,
              <Badge tone={statusTone(s.status)}>{s.status}</Badge>,
            ])}
          />
        </Card>

        <Card title="Department Overview">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={deptChart} margin={{ left: -10 }}>
              <XAxis
                dataKey="dept"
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
                dataKey="count"
                fill="var(--color-foreground)"
                radius={[4, 4, 0, 0]}
                name="Employees"
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card title="Recent Employee Activity">
        <Table
          headers={["Employee", "Activity", "Date", "Actions"]}
          rows={[
            [
              "Diana Torres",
              "New Employee Added",
              "Feb 28, 2024",
              <Button variant="link">View Profile</Button>,
            ],

            [
              "Carmen Santos",
              "Leave Approved",
              "Aug 1, 2024",
              <Button variant="link">View Profile</Button>,
            ],

            [
              "Ana Reyes",
              "Payroll Processed",
              "Jul 31, 2024",
              <Button variant="link">View Profile</Button>,
            ],

            [
              "Jose Bautista",
              "Schedule Updated",
              "Jul 29, 2024",
              <Button variant="link">View Profile</Button>,
            ],
          ]}
        />
      </Card>
    </>
  );
}
