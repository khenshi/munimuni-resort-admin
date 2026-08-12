"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";

interface WalkinDialogProps {
  setShowWalkinDialog: (value: boolean) => void;
}

export function WalkinDialog({ setShowWalkinDialog }: WalkinDialogProps) {
  return (
    <Dialog
      title="Register Walk-in Guest"
      onClose={() => setShowWalkinDialog(false)}
    >
      <Field label="Guest Name" required>
        <Input placeholder="Full name" />
      </Field>
      <Field label="Contact Number">
        <Input placeholder="+63 9xx xxx xxxx" />
      </Field>
      <Field label="Accommodation" required>
        <Select
          options={[
            "Cottage A-1",
            "Beach Villa 1",
            "Deluxe Room 3",
            "Glamping Tent 1",
          ]}
          placeholder="Select available unit"
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Check-in Date" required>
          <Input type="date" />
        </Field>
        <Field label="Check-out Date" required>
          <Input type="date" />
        </Field>
      </div>
      <Field label="Number of Guests">
        <Input type="number" placeholder="2" />
      </Field>
      <Field label="Payment Method" required>
        <Select
          options={["Cash", "GCash", "BPI"]}
          placeholder="Select method"
        />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowWalkinDialog(false)}>
          Cancel
        </Button>
        <Button onClick={() => setShowWalkinDialog(false)}>
          Confirm Booking
        </Button>
      </div>
    </Dialog>
  );
}
