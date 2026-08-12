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
      <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
        <Input placeholder="Search employees..." style={{ maxWidth: 300 }} />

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
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>
              {e.id}
            </span>,
            <span style={{ fontWeight: 500 }}>{e.name}</span>,
            e.position,
            e.department,
            e.contact,
            <StatusBadge status={e.status} />,
            e.hireDate,
            <div style={{ display: "flex", gap: 6 }}>
              <ActionBtn
                label="Profile"
                onClick={() => setSelectedEmployee(i)}
              />

              <ActionBtn label="Edit" color="#737373" />
              <ActionBtn label="Archive" color="#b91c1c" />
            </div>,
          ])}
          onRowClick={setSelectedEmployee}
        />
      </Card>
    </>
  );
}
