"use client";

import { Button, Table, Badge, Card, Input, Select } from "@/components/ui";
import { employees } from "../data";
import { statusTone } from "../status";

interface EmployeesSectionProps {
  setShowAddDialog: (value: boolean) => void;
  setSelectedEmployee: (value: number | null) => void;
}

export function EmployeesSection({
  setShowAddDialog,
  setSelectedEmployee,
}: EmployeesSectionProps) {
  return (
    <>
      <div className="flex gap-3 mb-5">
        <Input placeholder="Search employees..." className="max-w-[300px]" />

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

        <Button onClick={() => setShowAddDialog(true)}>+ Add Employee</Button>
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
            <span className="font-mono text-[11px]">{e.id}</span>,
            <span className="font-medium">{e.name}</span>,
            e.position,
            e.department,
            e.contact,
            <Badge tone={statusTone(e.status)}>{e.status}</Badge>,
            e.hireDate,
            <div className="flex gap-1.5">
              <Button variant="link" onClick={() => setSelectedEmployee(i)}>
                Profile
              </Button>

              <Button variant="link" className="text-muted-foreground">
                Edit
              </Button>
              <Button variant="link" className="text-destructive">
                Archive
              </Button>
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
