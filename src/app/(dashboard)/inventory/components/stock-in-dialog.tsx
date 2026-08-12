"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import { inventoryList } from "../data";

interface StockInDialogProps {
  setShowStockInDialog: (value: boolean) => void;
}

export function StockInDialog({ setShowStockInDialog }: StockInDialogProps) {
  return (
    <Dialog title="Stock In" onClose={() => setShowStockInDialog(false)}>
      <Field label="Item" required>
        <Select
          options={inventoryList.map((i) => i.name)}
          placeholder="Select item"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quantity" required>
          <Input type="number" placeholder="0" />
        </Field>
        <Field label="Supplier">
          <Input placeholder="Supplier name" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Purchase Cost">
          <Input placeholder="₱0.00" />
        </Field>
        <Field label="Invoice Number">
          <Input placeholder="Invoice #" />
        </Field>
      </div>
      <Field label="Date Received" required>
        <Input type="date" />
      </Field>
      <Field label="Received By">
        <Input placeholder="Staff name" />
      </Field>
      <Field label="Notes">
        <Input placeholder="Optional notes" />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowStockInDialog(false)}>
          Cancel
        </Button>
        <Button onClick={() => setShowStockInDialog(false)}>
          Confirm Stock In
        </Button>
      </div>
    </Dialog>
  );
}
