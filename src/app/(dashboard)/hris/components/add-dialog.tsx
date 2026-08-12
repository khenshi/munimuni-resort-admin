"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";

interface AddDialogProps {
  setShowAddDialog: (value: boolean) => void;
}

export function AddDialog({ setShowAddDialog }: AddDialogProps) {
  return (
    <Dialog title="Add New Employee" onClose={() => setShowAddDialog(false)}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="First Name" required>
          <Input placeholder="First name" />
        </Field>
        <Field label="Last Name" required>
          <Input placeholder="Last name" />
        </Field>
        <Field label="Date of Birth">
          <Input type="date" />
        </Field>
        <Field label="Gender">
          <Select options={["Male", "Female", "Other"]} />
        </Field>
      </div>
      <Field label="Address">
        <Input placeholder="Home address" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Contact Number" required>
          <Input placeholder="+63 9xx xxx xxxx" />
        </Field>
        <Field label="Email">
          <Input type="email" placeholder="email@example.com" />
        </Field>
      </div>
      <Field label="Emergency Contact">
        <Input placeholder="Name and number" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Position" required>
          <Input placeholder="e.g. Housekeeping Staff" />
        </Field>
        <Field label="Department" required>
          <Select
            options={[
              "Front Desk",
              "Housekeeping",
              "Maintenance",
              "Administration",
              "Security",
              "Others",
            ]}
          />
        </Field>
        <Field label="Hire Date" required>
          <Input type="date" />
        </Field>
        <Field label="Salary">
          <Input placeholder="₱0.00 / month" />
        </Field>
      </div>
      <Field label="Employment Type">
        <Select options={["Full-Time", "Part-Time", "Contract"]} />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowAddDialog(false)}>
          Cancel
        </Button>
        <Button onClick={() => setShowAddDialog(false)}>Save Employee</Button>
      </div>
    </Dialog>
  );
}
