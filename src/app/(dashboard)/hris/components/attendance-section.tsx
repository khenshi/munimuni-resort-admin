"use client";

import {
  Button,
  Table,
  Badge,
  Card,
  Input,
  Select,
  MetricCard,
} from "@/components/ui";
import { attendanceList } from "../data";
import { statusTone } from "../status";

interface AttendanceSectionProps {
  setShowAttendanceDialog: (value: boolean) => void;
}

export function AttendanceSection({
  setShowAttendanceDialog,
}: AttendanceSectionProps) {
  return (
    <>
      <div className="flex gap-3 mb-5">
        <Input type="date" className="max-w-[180px]" />
        <Select
          options={[
            "All Departments",
            "Front Desk",
            "Housekeeping",
            "Maintenance",
            "Administration",
            "Security",
          ]}
        />

        <Button
          variant="secondary"
          onClick={() => setShowAttendanceDialog(true)}
        >
          + Record Attendance
        </Button>
      </div>
      <Card title="Attendance List — August 3, 2024">
        <Table
          headers={[
            "Employee",
            "Date",
            "Time In",
            "Time Out",
            "Total Hours",
            "Status",
          ]}
          rows={attendanceList.map((a) => [
            <span className="font-medium">{a.employee}</span>,
            a.date,
            <span className="font-mono text-xs">{a.timeIn}</span>,
            <span className="font-mono text-xs">{a.timeOut}</span>,
            <span className="font-mono text-xs">{a.totalHours}</span>,
            <Badge tone={statusTone(a.status)}>{a.status}</Badge>,
          ])}
        />
      </Card>
      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Attendance Summary — August 2024
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>

      <div className="grid grid-cols-4 gap-3.5">
        <MetricCard label="Days Present" value="17" description="Average" />

        <MetricCard label="Days Late" value="3" description="Total incidents" />

        <MetricCard label="Days Absent" value="1" description="Total" />

        <MetricCard
          label="Overtime Hours"
          value="12h"
          description="Total this month"
        />
      </div>
    </>
  );
}
