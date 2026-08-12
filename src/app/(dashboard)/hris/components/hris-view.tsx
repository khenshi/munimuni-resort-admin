"use client";

import { useState } from "react";
import { PageHeader, Button, Tabs } from "@/components/ui";
import { SummarySection } from "./summary-section";
import { EmployeesSection } from "./employees-section";
import { AttendanceSection } from "./attendance-section";
import { WorkScheduleSection } from "./work-schedule-section";
import { AddDialog } from "./add-dialog";
import { AttendanceDialog } from "./attendance-dialog";
import { EmployeeProfileDialog } from "./employee-profile-dialog";

export function HrisView() {
  const [tab, setTab] = useState("Summary");
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showAttendanceDialog, setShowAttendanceDialog] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<number | null>(null);

  return (
    <div>
      <PageHeader
        title="Staff roster"
        subtitle="Attendance, leave, and payroll snapshot"
      >
        <Button
          variant="secondary"
          onClick={() => setShowAttendanceDialog(true)}
        >
          Record Attendance
        </Button>
        <Button variant="secondary">Approve Leave</Button>
        <Button variant="secondary">Process Payroll</Button>
        <Button onClick={() => setShowAddDialog(true)}>+ Add Employee</Button>
      </PageHeader>

      <Tabs
        tabs={["Summary", "Employees", "Attendance", "Work Schedule"]}
        active={tab}
        onChange={setTab}
      />

      {tab === "Summary" && <SummarySection />}

      {tab === "Employees" && (
        <EmployeesSection
          setShowAddDialog={setShowAddDialog}
          setSelectedEmployee={setSelectedEmployee}
        />
      )}

      {tab === "Attendance" && (
        <AttendanceSection setShowAttendanceDialog={setShowAttendanceDialog} />
      )}

      {tab === "Work Schedule" && <WorkScheduleSection />}

      {showAddDialog && <AddDialog setShowAddDialog={setShowAddDialog} />}

      {showAttendanceDialog && (
        <AttendanceDialog setShowAttendanceDialog={setShowAttendanceDialog} />
      )}

      {selectedEmployee !== null && (
        <EmployeeProfileDialog
          selectedEmployee={selectedEmployee}
          setSelectedEmployee={setSelectedEmployee}
        />
      )}
    </div>
  );
}
