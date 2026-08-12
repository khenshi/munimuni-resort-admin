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
      <div
        style={{
          background: "#fef6e4",
          borderRadius: 8,
          padding: "12px 16px",
          marginBottom: 16,
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: 13,
            color: "#525252",
            fontWeight: 500,
          }}
        >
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
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 8,
        }}
      >
        <Btn variant="secondary" onClick={() => setShowCheckoutModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowCheckoutModal(false)}>Confirm Check-out</Btn>
      </div>
    </Modal>
  );
}
