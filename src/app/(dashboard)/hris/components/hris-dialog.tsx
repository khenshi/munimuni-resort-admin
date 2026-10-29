import { Button, Dialog, Field, Input } from "@/components/ui";

export type HrisAction = "attendance" | "leave" | "payroll" | "employee";
const titles: Record<HrisAction, string> = {
  attendance: "Record attendance",
  leave: "Approve leave",
  payroll: "Process payroll",
  employee: "Add employee",
};

export function HrisDialog({
  action,
  onClose,
}: {
  action: HrisAction;
  onClose: () => void;
}) {
  return (
    <Dialog title={titles[action]} onClose={onClose}>
      <p className="mt-0 mb-5 text-sm leading-6 text-foreground-muted">
        Preview this staff workflow. No employee or payroll records are changed.
      </p>
      <form
        onSubmit={(event) => event.preventDefault()}
        className="grid gap-4 sm:grid-cols-2"
      >
        {action === "attendance" && (
          <>
            <Field label="Employee" required>
              <Input placeholder="Search employee" />
            </Field>
            <Field label="Date" required>
              <Input type="date" />
            </Field>
            <Field label="Clock-in time" required>
              <Input type="time" />
            </Field>
            <Field label="Clock-out time">
              <Input type="time" />
            </Field>
          </>
        )}
        {action === "leave" && (
          <>
            <Field label="Employee" required>
              <Input placeholder="Search employee" />
            </Field>
            <Field label="Start date" required>
              <Input type="date" />
            </Field>
            <Field label="End date" required>
              <Input type="date" />
            </Field>
            <Field label="Reason" required>
              <Input placeholder="Explain the leave request" />
            </Field>
          </>
        )}
        {action === "payroll" && (
          <>
            <Field label="Pay period start" required>
              <Input type="date" />
            </Field>
            <Field label="Pay period end" required>
              <Input type="date" />
            </Field>
            <Field label="Department">
              <Input placeholder="Enter department" />
            </Field>
          </>
        )}
        {action === "employee" && (
          <>
            <Field label="Full name" required>
              <Input placeholder="Enter full name" autoComplete="name" />
            </Field>
            <Field label="Email address" required>
              <Input
                type="email"
                placeholder="Enter email address"
                autoComplete="email"
              />
            </Field>
            <Field label="Department" required>
              <Input placeholder="Enter department" />
            </Field>
            <Field label="Position" required>
              <Input placeholder="Enter position" />
            </Field>
          </>
        )}
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">
            HRIS integration is required to continue.
          </span>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button disabled>{titles[action]}</Button>
          </div>
        </div>
      </form>
    </Dialog>
  );
}
