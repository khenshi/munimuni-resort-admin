"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";

interface AccomDialogProps {
  setShowAccomDialog: (value: boolean) => void;
}

export function AccomDialog({ setShowAccomDialog }: AccomDialogProps) {
  return (
    <Dialog
      title="Create New Accommodation"
      onClose={() => setShowAccomDialog(false)}
    >
      <Field label="Name" required>
        <Input placeholder="e.g. Beachfront Cottage C" />
      </Field>
      <Field label="Description">
        <Input placeholder="Brief description" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Max People" required>
          <Input type="number" placeholder="6" />
        </Field>
        <Field label="Units" required>
          <Input type="number" placeholder="1" />
        </Field>
      </div>
      <Field label="Price Model" required>
        <Select
          options={[
            "Fixed - Same no matter guest number",
            "Flexible - Depends on guest number",
          ]}
          placeholder="Select model"
        />
      </Field>
      <Field label="Base Price" required>
        <Input placeholder="₱0.00 per night" />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowAccomDialog(false)}>
          Cancel
        </Button>
        <Button onClick={() => setShowAccomDialog(false)}>
          Save Accommodation
        </Button>
      </div>
    </Dialog>
  );
}
