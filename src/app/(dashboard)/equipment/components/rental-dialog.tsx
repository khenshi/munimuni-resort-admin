"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import { equipmentList } from "../data";

interface RentalDialogProps {
  setShowRentalDialog: (value: boolean) => void;
}

export function RentalDialog({ setShowRentalDialog }: RentalDialogProps) {
  return (
    <Dialog
      title="Create New Rental"
      onClose={() => setShowRentalDialog(false)}
    >
      <Field label="Select Guest" required>
        <Input placeholder="Search guest or booking..." />
      </Field>
      <Field label="Link to Booking (Optional)">
        <Input placeholder="Booking ID" />
      </Field>
      <Field label="Equipment" required>
        <Select
          options={equipmentList.map((e) => e.name)}
          placeholder="Select equipment"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quantity" required>
          <Input type="number" placeholder="1" />
        </Field>
        <Field label="Rental Fee">
          <Input placeholder="₱0.00" />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Rental Date" required>
          <Input type="date" />
        </Field>
        <Field label="Expected Return" required>
          <Input type="datetime-local" />
        </Field>
      </div>
      <Field label="Deposit Amount">
        <Input placeholder="₱0.00" />
      </Field>
      <Field label="Notes">
        <Input placeholder="Optional notes" />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowRentalDialog(false)}>
          Cancel
        </Button>
        <Button onClick={() => setShowRentalDialog(false)}>
          Confirm Rental
        </Button>
      </div>
    </Dialog>
  );
}
