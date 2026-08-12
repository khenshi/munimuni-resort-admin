"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface RefundDialogProps {
  setShowRefundModal: (value: boolean) => void;
}

export function RefundDialog({ setShowRefundModal }: RefundDialogProps) {
  return (
    <Modal title="Issue Refund" onClose={() => setShowRefundModal(false)}>
      <FormRow label="Select Booking" required>
        <Input placeholder="Search booking..." />
      </FormRow>
      <FormRow label="Refund Type">
        <Select options={["Accommodation", "Extras", "Equipment Rental"]} />
      </FormRow>
      <FormRow label="Refund Amount" required>
        <Input placeholder="₱0.00" />
      </FormRow>
      <FormRow label="Reason" required>
        <Input placeholder="Reason for refund" />
      </FormRow>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 8,
        }}
      >
        <Btn variant="secondary" onClick={() => setShowRefundModal(false)}>
          Cancel
        </Btn>
        <Btn variant="danger" onClick={() => setShowRefundModal(false)}>
          Process Refund
        </Btn>
      </div>
    </Modal>
  );
}
