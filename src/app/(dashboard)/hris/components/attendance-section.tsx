"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  SectionDivider,
  Input,
  Select,
  StatCard,
} from "@/components/ui";
import { attendanceList } from "../data";

interface AttendanceSectionProps {
  setShowAttendanceModal: (value: boolean) => void;
}

export function AttendanceSection({
  setShowAttendanceModal,
}: AttendanceSectionProps) {
  return (
    <>
      <div className="flex [gap:12px] [margin-bottom:20px]">
        <Input type="date" className="[max-width:180px]" />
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

        <Btn variant="secondary" onClick={() => setShowAttendanceModal(true)}>
          + Record Attendance
        </Btn>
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
            <span className="font-mono [font-size:12px]">{a.timeIn}</span>,
            <span className="font-mono [font-size:12px]">{a.timeOut}</span>,
            <span className="font-mono [font-size:12px]">{a.totalHours}</span>,
            <StatusBadge status={a.status} />,
          ])}
        />
      </Card>
      <SectionDivider label="Attendance Summary — August 2024" />

      <div className="grid [grid-template-columns:repeat(4,_1fr)] [gap:14px]">
        <StatCard label="Days Present" value="17" sub="Average" />

        <StatCard label="Days Late" value="3" sub="Total incidents" />

        <StatCard label="Days Absent" value="1" sub="Total" />

        <StatCard label="Overtime Hours" value="12h" sub="Total this month" />
      </div>
    </>
  );
}
