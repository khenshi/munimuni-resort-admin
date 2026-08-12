"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";

interface PayDialogProps {
  setShowPayDialog: (value: boolean) => void;
}

export function PayDialog({ setShowPayDialog }: PayDialogProps) {
  return (
    <Dialog title="Record Payment" onClose={() => setShowPayDialog(false)}>
      <Field label="Select Booking" required>
        <Input placeholder="Search booking ID or guest name..." />
      </Field>
      <div className="bg-background rounded-lg px-4 py-3 mb-4">
        <p className="mb-2 font-semibold text-[13.5px]">Payment Breakdown</p>
        {[
          ["Accommodation", "₱6,000"],
          ["Extras (Breakfast Package)", "₱900"],
          ["Equipment Rental", "₱0"],
        ].map(([l, v]) => (
          <div key={l} className="flex justify-between text-[13px] mb-1">
            <span className="text-muted-foreground">{l}</span>
            <span className="font-mono">{v}</span>
          </div>
        ))}
        <div className="border-t border-border mt-2 pt-2 flex justify-between font-bold text-sm">
          <span>Total Amount Due</span>
          <span className="font-mono">₱6,900</span>
        </div>
      </div>
      <Field label="Amount Paid" required>
        <Input placeholder="₱0.00" />
      </Field>
      <Field label="Payment Method" required>
        <Select
          options={["GCash", "BPI", "Cash", "Other"]}
          placeholder="Select method"
        />
      </Field>
      <Field label="Reference Number">
        <Input placeholder="e.g. GCash ref #" />
      </Field>
      <Field label="Payment Date" required>
        <Input type="date" />
      </Field>
      <Field label="Notes">
        <Input placeholder="Optional notes" />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowPayDialog(false)}>
          Cancel
        </Button>
        <Button onClick={() => setShowPayDialog(false)}>Confirm Payment</Button>
      </div>
    </Dialog>
  );
}
