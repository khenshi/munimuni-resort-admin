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
      <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
        <Input type="date" style={{ maxWidth: 180 }} />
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
            <span style={{ fontWeight: 500 }}>{a.employee}</span>,
            a.date,
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
              {a.timeIn}
            </span>,
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
              {a.timeOut}
            </span>,
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
              {a.totalHours}
            </span>,
            <StatusBadge status={a.status} />,
          ])}
        />
      </Card>
      <SectionDivider label="Attendance Summary — August 2024" />

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 14,
        }}
      >
        <StatCard label="Days Present" value="17" sub="Average" />

        <StatCard label="Days Late" value="3" sub="Total incidents" />

        <StatCard label="Days Absent" value="1" sub="Total" />

        <StatCard label="Overtime Hours" value="12h" sub="Total this month" />
      </div>
    </>
  );
}
