"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";

interface CheckoutDialogProps {
  setShowCheckoutDialog: (value: boolean) => void;
}

export function CheckoutDialog({ setShowCheckoutDialog }: CheckoutDialogProps) {
  return (
    <Dialog
      title="Process Check-out"
      onClose={() => setShowCheckoutDialog(false)}
    >
      <Field label="Booking ID or Guest Name" required>
        <Input placeholder="Search booking..." />
      </Field>
      <div className="bg-warning-soft rounded-lg px-4 py-3 mb-4">
        <p className="m-0 text-[13px] text-foreground-muted font-medium">
          BK-2024-0875 — The Cruz Family · Cottage A-2 · Checking out today
        </p>
      </div>
      <Field label="Room Condition">
        <Select
          options={[
            "Clean — No Issues",
            "Requires Cleaning",
            "Damage Reported",
          ]}
        />
      </Field>
      <Field label="Outstanding Balance">
        <Input placeholder="₱0.00" />
      </Field>
      <Field label="Notes">
        <Input placeholder="Any notes for housekeeping..." />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button
          variant="secondary"
          onClick={() => setShowCheckoutDialog(false)}
        >
          Cancel
        </Button>
        <Button onClick={() => setShowCheckoutDialog(false)}>
          Confirm Check-out
        </Button>
      </div>
    </Dialog>
  );
}
