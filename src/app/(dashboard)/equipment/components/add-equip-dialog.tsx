"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";

interface AddEquipDialogProps {
  setShowAddEquipDialog: (value: boolean) => void;
}

export function AddEquipDialog({ setShowAddEquipDialog }: AddEquipDialogProps) {
  return (
    <Dialog title="Add Equipment" onClose={() => setShowAddEquipDialog(false)}>
      <Field label="Equipment Name" required>
        <Input placeholder="e.g. Snorkeling Gear Set" />
      </Field>
      <Field label="Category" required>
        <Select
          options={[
            "Kayaks",
            "Paddle Boards",
            "Life Jackets",
            "Snorkeling Gear",
            "Beach Umbrellas",
            "Tables & Chairs",
            "Tents",
            "Other",
          ]}
        />
      </Field>
      <Field label="Description">
        <Input placeholder="Brief description" />
      </Field>
      <Field label="Total Quantity" required>
        <Input type="number" placeholder="1" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Rental Price (Per Hour)">
          <Input placeholder="₱0.00" />
        </Field>
        <Field label="Rental Price (Per Day)">
          <Input placeholder="₱0.00" />
        </Field>
      </div>
      <Field label="Deposit Required">
        <Input placeholder="₱0.00 (0 = no deposit)" />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button
          variant="secondary"
          onClick={() => setShowAddEquipDialog(false)}
        >
          Cancel
        </Button>
        <Button onClick={() => setShowAddEquipDialog(false)}>
          Save Equipment
        </Button>
      </div>
    </Dialog>
  );
}
