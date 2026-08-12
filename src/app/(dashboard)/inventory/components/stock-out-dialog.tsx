"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import { inventoryList } from "../data";

interface StockOutDialogProps {
  setShowStockOutDialog: (value: boolean) => void;
}

export function StockOutDialog({ setShowStockOutDialog }: StockOutDialogProps) {
  return (
    <Dialog title="Stock Out" onClose={() => setShowStockOutDialog(false)}>
      <Field label="Item" required>
        <Select
          options={inventoryList.map((i) => i.name)}
          placeholder="Select item"
        />
      </Field>
      <Field label="Quantity" required>
        <Input type="number" placeholder="0" />
      </Field>
      <Field label="Purpose" required>
        <Select
          options={[
            "Guest Use",
            "Housekeeping",
            "Maintenance",
            "Kitchen",
            "Office",
            "Damaged",
            "Other",
          ]}
        />
      </Field>
      <Field label="Issued To">
        <Input placeholder="Staff name or department" />
      </Field>
      <Field label="Date">
        <Input type="date" />
      </Field>
      <Field label="Notes">
        <Input placeholder="Optional notes" />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button
          variant="secondary"
          onClick={() => setShowStockOutDialog(false)}
        >
          Cancel
        </Button>
        <Button onClick={() => setShowStockOutDialog(false)}>
          Confirm Stock Out
        </Button>
      </div>
    </Dialog>
  );
}
