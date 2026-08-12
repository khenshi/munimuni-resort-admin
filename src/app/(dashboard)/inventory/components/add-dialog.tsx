"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";

interface AddDialogProps {
  setShowAddDialog: (value: boolean) => void;
}

export function AddDialog({ setShowAddDialog }: AddDialogProps) {
  return (
    <Dialog title="Add New Item" onClose={() => setShowAddDialog(false)}>
      <Field label="Item Name" required>
        <Input placeholder="e.g. Bed Linens (King)" />
      </Field>
      <Field label="Category" required>
        <Select
          options={[
            "Food & Beverages",
            "Cleaning Supplies",
            "Toiletries",
            "Office Supplies",
            "Maintenance Supplies",
            "Kitchen Supplies",
            "Pool Supplies",
            "Equipment Parts",
            "Others",
          ]}
        />
      </Field>
      <Field label="Description">
        <Input placeholder="Brief description" />
      </Field>
      <Field label="Unit" required>
        <Input placeholder="e.g. Piece, Set, Kg, Liter" />
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Initial Quantity">
          <Input type="number" placeholder="0" />
        </Field>
        <Field label="Min. Stock Level">
          <Input type="number" placeholder="0" />
        </Field>
        <Field label="Max. Stock Level">
          <Input type="number" placeholder="0" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Unit Cost">
          <Input placeholder="₱0.00" />
        </Field>
        <Field label="Supplier">
          <Input placeholder="Supplier name" />
        </Field>
      </div>
      <Field label="Storage Location">
        <Input placeholder="e.g. Stockroom B, Shelf 3" />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowAddDialog(false)}>
          Cancel
        </Button>
        <Button onClick={() => setShowAddDialog(false)}>Save Item</Button>
      </div>
    </Dialog>
  );
}
