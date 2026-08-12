"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";
import { accommodations, extrasList } from "../data";

interface AddDialogProps {
  setShowAddModal: (value: boolean) => void;
}

export function AddDialog({ setShowAddModal }: AddDialogProps) {
  return (
    <Modal title="Add New Booking" onClose={() => setShowAddModal(false)}>
      <FormRow label="Guest Name" required>
        <Input placeholder="Full name" />
      </FormRow>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <FormRow label="Check-in Date" required>
          <Input type="date" />
        </FormRow>
        <FormRow label="Check-out Date" required>
          <Input type="date" />
        </FormRow>
      </div>
      <FormRow label="Accommodation" required>
        <Select
          options={accommodations.map((a) => a.name)}
          placeholder="Select unit"
        />
      </FormRow>
      <FormRow label="Number of Guests" required>
        <Input type="number" placeholder="2" />
      </FormRow>
      <FormRow label="Extras">
        <Select
          options={extrasList.map((e) => e.name)}
          placeholder="Select extras (optional)"
        />
      </FormRow>
      <FormRow label="Payment Method" required>
        <Select
          options={["Cash", "GCash", "BPI", "Other"]}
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
        <Btn variant="secondary" onClick={() => setShowAddModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowAddModal(false)}>Add Booking</Btn>
      </div>
    </Modal>
  );
}
