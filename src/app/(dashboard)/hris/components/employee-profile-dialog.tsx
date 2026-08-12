import { Button, Dialog } from "@/components/ui";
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
    <Dialog
      title={`Employee Profile — ${employees[selectedEmployee].name}`}
      onClose={() => setSelectedEmployee(null)}
    >
      <div className="grid grid-cols-2 gap-4 mb-5">
        {[
          ["Employee ID", employees[selectedEmployee].id],
          ["Position", employees[selectedEmployee].position],
          ["Department", employees[selectedEmployee].department],
          ["Contact", employees[selectedEmployee].contact],
          ["Status", employees[selectedEmployee].status],
          ["Hire Date", employees[selectedEmployee].hireDate],
        ].map(([label, val]) => (
          <div key={label}>
            <p className="m-0 text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.05em] font-mono">
              {label}
            </p>
            <p className="mt-1 mb-0 text-sm text-foreground">{val}</p>
          </div>
        ))}
      </div>
      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Quick Info
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>
      <div className="flex gap-2.5">
        <Button variant="secondary">View Attendance</Button>
        <Button variant="secondary">View Payroll History</Button>
        <Button variant="secondary">View Leave History</Button>
      </div>
    </Dialog>
  );
}
