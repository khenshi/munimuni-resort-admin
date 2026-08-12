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
      <div className="grid [grid-template-columns:1fr_1fr] [gap:16px] [margin-bottom:20px]">
        {[
          ["Employee ID", employees[selectedEmployee].id],
          ["Position", employees[selectedEmployee].position],
          ["Department", employees[selectedEmployee].department],
          ["Contact", employees[selectedEmployee].contact],
          ["Status", employees[selectedEmployee].status],
          ["Hire Date", employees[selectedEmployee].hireDate],
        ].map(([label, val]) => (
          <div key={label}>
            <p className="[margin:0px] [font-size:11px] font-semibold text-muted-foreground [text-transform:uppercase] [letter-spacing:0.05em] font-mono">
              {label}
            </p>
            <p className="[margin:4px_0_0] [font-size:14px] text-foreground">
              {val}
            </p>
          </div>
        ))}
      </div>
      <SectionDivider label="Quick Info" />
      <div className="flex [gap:10px]">
        <Btn variant="secondary">View Attendance</Btn>
        <Btn variant="secondary">View Payroll History</Btn>
        <Btn variant="secondary">View Leave History</Btn>
      </div>
    </Modal>
  );
}
