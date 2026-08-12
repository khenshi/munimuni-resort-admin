"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";

interface ReturnDialogProps {
  setShowReturnDialog: (value: boolean) => void;
}

export function ReturnDialog({ setShowReturnDialog }: ReturnDialogProps) {
  return (
    <Dialog title="Return Equipment" onClose={() => setShowReturnDialog(false)}>
      <Field label="Rental ID" required>
        <Input placeholder="e.g. RNT-2024-0234" />
      </Field>
      <div className="bg-background rounded-lg px-4 py-3 mb-4">
        <p className="m-0 text-[13px] font-medium">
          Kayak (2-person) · James Reyes · Due: Aug 3, 5PM
        </p>
      </div>
      <Field label="Quantity Returned">
        <Input type="number" placeholder="1" />
      </Field>
      <Field label="Return Date" required>
        <Input type="date" />
      </Field>
      <Field label="Condition" required>
        <Select options={["Excellent", "Good", "Damaged", "Lost"]} />
      </Field>
      <Field label="Damage Fee">
        <Input placeholder="₱0.00 (if damaged)" />
      </Field>
      <Field label="Refund Deposit?">
        <Select
          options={[
            "Yes — Full Refund",
            "Yes — Partial Refund",
            "No — Retain Deposit",
          ]}
        />
      </Field>
      <Field label="Notes">
        <Input placeholder="Optional notes" />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowReturnDialog(false)}>
          Cancel
        </Button>
        <Button onClick={() => setShowReturnDialog(false)}>
          Complete Return
        </Button>
      </div>
    </Dialog>
  );
}
