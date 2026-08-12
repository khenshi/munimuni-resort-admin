"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";

interface AddDialogProps {
  setShowAddDialog: (value: boolean) => void;
}

export function AddDialog({ setShowAddDialog }: AddDialogProps) {
  return (
    <Dialog title="Add New Guest" onClose={() => setShowAddDialog(false)}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="First Name" required>
          <Input placeholder="First name" />
        </Field>
        <Field label="Last Name" required>
          <Input placeholder="Last name" />
        </Field>
      </div>
      <Field label="Date of Birth">
        <Input type="date" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Gender">
          <Select options={["Male", "Female", "Other"]} />
        </Field>
        <Field label="Nationality">
          <Input placeholder="e.g. Filipino" />
        </Field>
      </div>
      <Field label="Contact Number" required>
        <Input placeholder="+63 9xx xxx xxxx" />
      </Field>
      <Field label="Email" required>
        <Input type="email" placeholder="email@example.com" />
      </Field>
      <Field label="Emergency Contact">
        <Input placeholder="Name and number" />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowAddDialog(false)}>
          Cancel
        </Button>
        <Button onClick={() => setShowAddDialog(false)}>Save Guest</Button>
      </div>
    </Dialog>
  );
}
