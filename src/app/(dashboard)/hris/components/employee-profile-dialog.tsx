"use client";

import { Btn, SectionDivider, Modal } from "@/components/ui";
import { employees } from "../data";

interface EmployeeProfileDialogProps {
  selectedEmployee: number;
  setSelectedEmployee: (value: number | null) => void;
}

export function EmployeeProfileDialog({
  selectedEmployee,
  setSelectedEmployee,
}: EmployeeProfileDialogProps) {
  return (
    <Modal
      title={`Employee Profile — ${employees[selectedEmployee].name}`}
      onClose={() => setSelectedEmployee(null)}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 16,
          marginBottom: 20,
        }}
      >
        {[
          ["Employee ID", employees[selectedEmployee].id],
          ["Position", employees[selectedEmployee].position],
          ["Department", employees[selectedEmployee].department],
          ["Contact", employees[selectedEmployee].contact],
          ["Status", employees[selectedEmployee].status],
          ["Hire Date", employees[selectedEmployee].hireDate],
        ].map(([label, val]) => (
          <div key={label}>
            <p
              style={{
                margin: 0,
                fontSize: 11,
                fontWeight: 600,
                color: "#737373",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                fontFamily: "var(--font-mono)",
              }}
            >
              {label}
            </p>
            <p style={{ margin: "4px 0 0", fontSize: 14, color: "#142428" }}>
              {val}
            </p>
          </div>
        ))}
      </div>
      <SectionDivider label="Quick Info" />
      <div style={{ display: "flex", gap: 10 }}>
        <Btn variant="secondary">View Attendance</Btn>
        <Btn variant="secondary">View Payroll History</Btn>
        <Btn variant="secondary">View Leave History</Btn>
      </div>
    </Modal>
  );
}
