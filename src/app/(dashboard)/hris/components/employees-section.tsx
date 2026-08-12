"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  Input,
  Select,
  ActionBtn,
} from "@/components/ui";
import { employees } from "../data";

interface EmployeesSectionProps {
  setShowAddModal: (value: boolean) => void;
  setSelectedEmployee: (value: number | null) => void;
}

export function EmployeesSection({
  setShowAddModal,
  setSelectedEmployee,
}: EmployeesSectionProps) {
  return (
    <>
      <div className="flex [gap:12px] [margin-bottom:20px]">
        <Input
          placeholder="Search employees..."
          className="[max-width:300px]"
        />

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

        <Select options={["All Statuses", "Active", "On Leave", "Resigned"]} />

        <Btn onClick={() => setShowAddModal(true)}>+ Add Employee</Btn>
      </div>
      <Card>
        <Table
          headers={[
            "Employee ID",
            "Full Name",
            "Position",
            "Department",
            "Contact",
            "Status",
            "Hire Date",
            "Actions",
          ]}
          rows={employees.map((e, i) => [
            <span className="font-mono [font-size:11px]">{e.id}</span>,
            <span className="font-medium">{e.name}</span>,
            e.position,
            e.department,
            e.contact,
            <StatusBadge status={e.status} />,
            e.hireDate,
            <div className="flex [gap:6px]">
              <ActionBtn
                label="Profile"
                onClick={() => setSelectedEmployee(i)}
              />

              <ActionBtn label="Edit" tone="muted" />
              <ActionBtn label="Archive" tone="destructive" />
            </div>,
          ])}
          onRowClick={setSelectedEmployee}
        />
      </Card>
    </>
  );
}
