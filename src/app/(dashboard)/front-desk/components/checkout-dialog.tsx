"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface CheckoutDialogProps {
  setShowCheckoutModal: (value: boolean) => void;
}

export function CheckoutDialog({ setShowCheckoutModal }: CheckoutDialogProps) {
  return (
    <Modal
      title="Process Check-out"
      onClose={() => setShowCheckoutModal(false)}
    >
      <FormRow label="Booking ID or Guest Name" required>
        <Input placeholder="Search booking..." />
      </FormRow>
      <div className="bg-warning-soft [border-radius:8px] [padding:12px_16px] [margin-bottom:16px]">
        <p className="[margin:0px] [font-size:13px] text-foreground-muted font-medium">
          BK-2024-0875 — The Cruz Family · Cottage A-2 · Checking out today
        </p>
      </div>
      <FormRow label="Room Condition">
        <Select
          options={[
            "Clean — No Issues",
            "Requires Cleaning",
            "Damage Reported",
          ]}
        />
      </FormRow>
      <FormRow label="Outstanding Balance">
        <Input placeholder="₱0.00" />
      </FormRow>
      <FormRow label="Notes">
        <Input placeholder="Any notes for housekeeping..." />
      </FormRow>
      <div className="flex justify-end [gap:10px] [margin-top:8px]">
        <Btn variant="secondary" onClick={() => setShowCheckoutModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowCheckoutModal(false)}>Confirm Check-out</Btn>
      </div>
    </Modal>
  );
}
