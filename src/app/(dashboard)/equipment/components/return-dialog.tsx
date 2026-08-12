"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface ReturnDialogProps {
  setShowReturnModal: (value: boolean) => void;
}

export function ReturnDialog({ setShowReturnModal }: ReturnDialogProps) {
  return (
    <Modal title="Return Equipment" onClose={() => setShowReturnModal(false)}>
      <FormRow label="Rental ID" required>
        <Input placeholder="e.g. RNT-2024-0234" />
      </FormRow>
      <div
        style={{
          background: "var(--bg)",
          borderRadius: 8,
          padding: "12px 16px",
          marginBottom: 16,
        }}
      >
        <p style={{ margin: 0, fontSize: 13, fontWeight: 500 }}>
          Kayak (2-person) · James Reyes · Due: Aug 3, 5PM
        </p>
      </div>
      <FormRow label="Quantity Returned">
        <Input type="number" placeholder="1" />
      </FormRow>
      <FormRow label="Return Date" required>
        <Input type="date" />
      </FormRow>
      <FormRow label="Condition" required>
        <Select options={["Excellent", "Good", "Damaged", "Lost"]} />
      </FormRow>
      <FormRow label="Damage Fee">
        <Input placeholder="₱0.00 (if damaged)" />
      </FormRow>
      <FormRow label="Refund Deposit?">
        <Select
          options={[
            "Yes — Full Refund",
            "Yes — Partial Refund",
            "No — Retain Deposit",
          ]}
        />
      </FormRow>
      <FormRow label="Notes">
        <Input placeholder="Optional notes" />
      </FormRow>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 8,
        }}
      >
        <Btn variant="secondary" onClick={() => setShowReturnModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowReturnModal(false)}>Complete Return</Btn>
      </div>
    </Modal>
  );
}
