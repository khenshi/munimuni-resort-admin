"use client";

import { useState } from "react";
import { PageHeader, Btn, TabBar } from "@/components/ui";
import { SummarySection } from "./summary-section";
import { EmployeesSection } from "./employees-section";
import { AttendanceSection } from "./attendance-section";
import { WorkScheduleSection } from "./work-schedule-section";
import { AddDialog } from "./add-dialog";
import { AttendanceDialog } from "./attendance-dialog";
import { EmployeeProfileDialog } from "./employee-profile-dialog";

export function HrisView() {
  const [tab, setTab] = useState("Summary");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAttendanceModal, setShowAttendanceModal] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<number | null>(null);

  return (
    <div>
      <PageHeader
        title="Staff roster"
        subtitle="Attendance, leave, and payroll snapshot"
      >
        <Btn variant="secondary" onClick={() => setShowAttendanceModal(true)}>
          Record Attendance
        </Btn>
        <Btn variant="secondary">Approve Leave</Btn>
        <Btn variant="secondary">Process Payroll</Btn>
        <Btn onClick={() => setShowAddModal(true)}>+ Add Employee</Btn>
      </PageHeader>

      <TabBar
        tabs={["Summary", "Employees", "Attendance", "Work Schedule"]}
        active={tab}
        onChange={setTab}
      />

      {tab === "Summary" && <SummarySection />}

      {tab === "Employees" && (
        <EmployeesSection
          setShowAddModal={setShowAddModal}
          setSelectedEmployee={setSelectedEmployee}
        />
      )}

      {tab === "Attendance" && (
        <AttendanceSection setShowAttendanceModal={setShowAttendanceModal} />
      )}

      {tab === "Work Schedule" && <WorkScheduleSection />}

      {showAddModal && <AddDialog setShowAddModal={setShowAddModal} />}

      {showAttendanceModal && (
        <AttendanceDialog setShowAttendanceModal={setShowAttendanceModal} />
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
