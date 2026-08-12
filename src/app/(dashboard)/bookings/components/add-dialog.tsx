"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import { accommodations, extrasList } from "../data";

interface AddDialogProps {
  setShowAddDialog: (value: boolean) => void;
}

export function AddDialog({ setShowAddDialog }: AddDialogProps) {
  return (
    <Dialog title="Add New Booking" onClose={() => setShowAddDialog(false)}>
      <Field label="Guest Name" required>
        <Input placeholder="Full name" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Check-in Date" required>
          <Input type="date" />
        </Field>
        <Field label="Check-out Date" required>
          <Input type="date" />
        </Field>
      </div>
      <Field label="Accommodation" required>
        <Select
          options={accommodations.map((a) => a.name)}
          placeholder="Select unit"
        />
      </Field>
      <Field label="Number of Guests" required>
        <Input type="number" placeholder="2" />
      </Field>
      <Field label="Extras">
        <Select
          options={extrasList.map((e) => e.name)}
          placeholder="Select extras (optional)"
        />
      </Field>
      <Field label="Payment Method" required>
        <Select
          options={["Cash", "GCash", "BPI", "Other"]}
          placeholder="Select method"
        />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowAddDialog(false)}>
          Cancel
        </Button>
        <Button onClick={() => setShowAddDialog(false)}>Add Booking</Button>
      </div>
    </Dialog>
  );
}
