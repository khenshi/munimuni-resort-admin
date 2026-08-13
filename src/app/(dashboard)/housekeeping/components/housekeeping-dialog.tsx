import { Button, Dialog, Field, Input, Select } from "@/components/ui";

export type HousekeepingAction = "maintenance" | "assign" | "ready" | "task";
const titles: Record<HousekeepingAction, string> = {
  maintenance: "Report maintenance",
  assign: "Assign staff",
  ready: "Mark room ready",
  task: "Create cleaning task",
};

export function HousekeepingDialog({
  action,
  onClose,
}: {
  action: HousekeepingAction;
  onClose: () => void;
}) {
  return (
    <Dialog title={titles[action]} onClose={onClose}>
      <p className="mt-0 mb-5 text-sm leading-6 text-foreground-muted">
        Preview this housekeeping workflow. No room or task state is changed.
      </p>
      <form
        onSubmit={(event) => event.preventDefault()}
        className="grid gap-4 sm:grid-cols-2"
      >
        {action === "maintenance" && (
          <>
            <Field label="Room or area" required>
              <Input placeholder="Enter location" />
            </Field>
            <Field label="Priority" required>
              <Select
                options={["Low", "Normal", "Urgent"]}
                placeholder="Select priority"
                defaultValue=""
              />
            </Field>
            <Field label="Issue" required>
              <Input placeholder="Describe the issue" />
            </Field>
          </>
        )}
        {action === "assign" && (
          <>
            <Field label="Task reference" required>
              <Input placeholder="Enter task reference" />
            </Field>
            <Field label="Staff member" required>
              <Input placeholder="Search staff member" />
            </Field>
          </>
        )}
        {action === "ready" && (
          <>
            <Field label="Room" required>
              <Input placeholder="Search room" />
            </Field>
            <Field label="Inspection status" required>
              <Select
                options={["Inspection complete", "Inspection not required"]}
                placeholder="Select status"
                defaultValue=""
              />
            </Field>
          </>
        )}
        {action === "task" && (
          <>
            <Field label="Room" required>
              <Input placeholder="Search room" />
            </Field>
            <Field label="Assigned staff">
              <Input placeholder="Search staff member" />
            </Field>
            <Field label="Due date" required>
              <Input type="date" />
            </Field>
            <Field label="Priority" required>
              <Select
                options={["Low", "Normal", "Urgent"]}
                placeholder="Select priority"
                defaultValue=""
              />
            </Field>
          </>
        )}
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:col-span-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs text-muted-foreground">
            Housekeeping service integration is required to continue.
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
