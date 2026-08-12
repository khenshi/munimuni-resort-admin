"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface PayDialogProps {
  setShowPayModal: (value: boolean) => void;
}

export function PayDialog({ setShowPayModal }: PayDialogProps) {
  return (
    <Modal title="Record Payment" onClose={() => setShowPayModal(false)}>
      <FormRow label="Select Booking" required>
        <Input placeholder="Search booking ID or guest name..." />
      </FormRow>
      <div className="[background:var(--color-background)] [border-radius:8px] [padding:12px_16px] [margin-bottom:16px]">
        <p className="[margin:0_0_8px] font-semibold [font-size:13.5px]">
          Payment Breakdown
        </p>
        {[
          ["Accommodation", "₱6,000"],
          ["Extras (Breakfast Package)", "₱900"],
          ["Equipment Rental", "₱0"],
        ].map(([l, v]) => (
          <div
            key={l}
            className="flex justify-between [font-size:13px] [margin-bottom:4px]"
          >
            <span className="text-muted-foreground">{l}</span>
            <span className="font-mono">{v}</span>
          </div>
        ))}
        <div className="border-t border-border [margin-top:8px] [padding-top:8px] flex justify-between font-bold [font-size:14px]">
          <span>Total Amount Due</span>
          <span className="font-mono">₱6,900</span>
        </div>
      </div>
      <FormRow label="Amount Paid" required>
        <Input placeholder="₱0.00" />
      </FormRow>
      <FormRow label="Payment Method" required>
        <Select
          options={["GCash", "BPI", "Cash", "Other"]}
          placeholder="Select method"
        />
      </FormRow>
      <FormRow label="Reference Number">
        <Input placeholder="e.g. GCash ref #" />
      </FormRow>
      <FormRow label="Payment Date" required>
        <Input type="date" />
      </FormRow>
      <FormRow label="Notes">
        <Input placeholder="Optional notes" />
      </FormRow>
      <div className="flex justify-end [gap:10px] [margin-top:8px]">
        <Btn variant="secondary" onClick={() => setShowPayModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowPayModal(false)}>Confirm Payment</Btn>
      </div>
    </Modal>
  );
}
