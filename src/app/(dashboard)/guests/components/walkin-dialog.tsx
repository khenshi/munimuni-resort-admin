"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface WalkinDialogProps {
  setShowWalkinModal: (value: boolean) => void;
}

export function WalkinDialog({ setShowWalkinModal }: WalkinDialogProps) {
  return (
    <Modal
      title="Register Walk-in Guest"
      onClose={() => setShowWalkinModal(false)}
    >
      <FormRow label="Guest Name" required>
        <Input placeholder="Full name" />
      </FormRow>
      <FormRow label="Contact Number">
        <Input placeholder="+63 9xx xxx xxxx" />
      </FormRow>
      <FormRow label="Accommodation" required>
        <Select
          options={[
            "Cottage A-1",
            "Beach Villa 1",
            "Deluxe Room 3",
            "Glamping Tent 1",
          ]}
          placeholder="Select available unit"
        />
      </FormRow>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <FormRow label="Check-in Date" required>
          <Input type="date" />
        </FormRow>
        <FormRow label="Check-out Date" required>
          <Input type="date" />
        </FormRow>
      </div>
      <FormRow label="Number of Guests">
        <Input type="number" placeholder="2" />
      </FormRow>
      <FormRow label="Payment Method" required>
        <Select
          options={["Cash", "GCash", "BPI"]}
          placeholder="Select method"
        />
      </FormRow>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 8,
        }}
      >
        <Btn variant="secondary" onClick={() => setShowWalkinModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowWalkinModal(false)}>Confirm Booking</Btn>
      </div>
    </Modal>
  );
}
