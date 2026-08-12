"use client";

import { Table, StatusBadge, Card, ActionBtn, StatCard } from "@/components/ui";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { todaySchedule, deptChart } from "../data";

export function SummarySection() {
  return (
    <>
      <div className="grid [grid-template-columns:repeat(5,_1fr)] [gap:14px] [margin-bottom:24px]">
        <StatCard
          label="Total Employees"
          value="20"
          sub="Active staff"
          accent
        />

        <StatCard label="On Duty Today" value="17" sub="Scheduled" />

        <StatCard label="On Leave" value="2" sub="Approved" />

        <StatCard label="Attendance Today" value="16/17" sub="1 absent" />

        <StatCard label="Payroll (Month)" value="₱186,400" sub="Aug 2024" />
      </div>

      <div className="grid [grid-template-columns:1fr_1fr] [gap:20px] [margin-bottom:20px]">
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
              <span className="font-mono [font-size:12px]">{s.timeIn}</span>,
              <span className="font-mono [font-size:12px]">{s.timeOut}</span>,
              <StatusBadge status={s.status} />,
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
              <ActionBtn label="View Profile" />,
            ],

            [
              "Carmen Santos",
              "Leave Approved",
              "Aug 1, 2024",
              <ActionBtn label="View Profile" />,
            ],

            [
              "Ana Reyes",
              "Payroll Processed",
              "Jul 31, 2024",
              <ActionBtn label="View Profile" />,
            ],

            [
              "Jose Bautista",
              "Schedule Updated",
              "Jul 29, 2024",
              <ActionBtn label="View Profile" />,
            ],
          ]}
        />
      </Card>
    </>
  );
}
