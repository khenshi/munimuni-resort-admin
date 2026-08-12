"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import { roomStatusList, staffList } from "../data";

interface TaskDialogProps {
  setShowTaskDialog: (value: boolean) => void;
}

export function TaskDialog({ setShowTaskDialog }: TaskDialogProps) {
  return (
    <Dialog
      title="Create Cleaning Task"
      onClose={() => setShowTaskDialog(false)}
    >
      <Field label="Accommodation" required>
        <Select
          options={roomStatusList.map((r) => r.accommodation)}
          placeholder="Select unit"
        />
      </Field>
      <Field label="Task Type" required>
        <Select
          options={[
            "Check-out Cleaning",
            "Stayover Cleaning",
            "Deep Cleaning",
            "Inspection",
          ]}
        />
      </Field>
      <Field label="Assign Staff" required>
        <Select
          options={staffList
            .filter((s) => s.status !== "Off Duty")
            .map((s) => s.name)}
          placeholder="Select staff"
        />
      </Field>
      <Field label="Priority" required>
        <Select options={["Low", "Medium", "High", "Urgent"]} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Due Date">
          <Input type="date" />
        </Field>
        <Field label="Due Time">
          <Input type="time" />
        </Field>
      </div>
      <Field label="Notes">
        <Input placeholder="Optional notes or checklist" />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowTaskDialog(false)}>
          Cancel
        </Button>
        <Button onClick={() => setShowTaskDialog(false)}>Save Task</Button>
      </div>
    </Dialog>
  );
}
