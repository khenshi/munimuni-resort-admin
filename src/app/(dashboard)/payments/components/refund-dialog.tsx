"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";

interface RefundDialogProps {
  setShowRefundDialog: (value: boolean) => void;
}

export function RefundDialog({ setShowRefundDialog }: RefundDialogProps) {
  return (
    <Dialog title="Issue Refund" onClose={() => setShowRefundDialog(false)}>
      <Field label="Select Booking" required>
        <Input placeholder="Search booking..." />
      </Field>
      <Field label="Refund Type">
        <Select options={["Accommodation", "Extras", "Equipment Rental"]} />
      </Field>
      <Field label="Refund Amount" required>
        <Input placeholder="₱0.00" />
      </Field>
      <Field label="Reason" required>
        <Input placeholder="Reason for refund" />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowRefundDialog(false)}>
          Cancel
        </Button>
        <Button variant="danger" onClick={() => setShowRefundDialog(false)}>
          Process Refund
        </Button>
      </div>
    </Dialog>
  );
}
