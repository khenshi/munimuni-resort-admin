"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface CheckinDialogProps {
  setShowCheckinModal: (value: boolean) => void;
}

export function CheckinDialog({ setShowCheckinModal }: CheckinDialogProps) {
  return (
    <Modal title="Process Check-in" onClose={() => setShowCheckinModal(false)}>
      <FormRow label="Booking ID or Guest Name" required>
        <Input placeholder="Search booking..." />
      </FormRow>
      <div
        style={{
          background: "#e8f2f9",
          borderRadius: 8,
          padding: "12px 16px",
          marginBottom: 16,
        }}
      >
        <p
          style={{
            margin: 0,
            fontSize: 13,
            color: "#1470af",
            fontWeight: 500,
          }}
        >
          BK-2024-0891 — Maria Santos · Cottage A-3 · Aug 3–5
        </p>
      </div>
      <FormRow label="Number of Guests Present">
        <Input type="number" placeholder="2" />
      </FormRow>
      <FormRow label="ID Verified">
        <Select options={["Yes", "No"]} />
      </FormRow>
      <FormRow label="Notes">
        <Input placeholder="Any special notes..." />
      </FormRow>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 8,
        }}
      >
        <Btn variant="secondary" onClick={() => setShowCheckinModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowCheckinModal(false)}>Confirm Check-in</Btn>
      </div>
    </Modal>
  );
}
