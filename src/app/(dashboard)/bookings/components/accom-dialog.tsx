"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface AccomDialogProps {
  setShowAccomModal: (value: boolean) => void;
}

export function AccomDialog({ setShowAccomModal }: AccomDialogProps) {
  return (
    <Modal
      title="Create New Accommodation"
      onClose={() => setShowAccomModal(false)}
    >
      <FormRow label="Name" required>
        <Input placeholder="e.g. Beachfront Cottage C" />
      </FormRow>
      <FormRow label="Description">
        <Input placeholder="Brief description" />
      </FormRow>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <FormRow label="Max People" required>
          <Input type="number" placeholder="6" />
        </FormRow>
        <FormRow label="Units" required>
          <Input type="number" placeholder="1" />
        </FormRow>
      </div>
      <FormRow label="Price Model" required>
        <Select
          options={[
            "Fixed - Same no matter guest number",
            "Flexible - Depends on guest number",
          ]}
          placeholder="Select model"
        />
      </FormRow>
      <FormRow label="Base Price" required>
        <Input placeholder="₱0.00 per night" />
      </FormRow>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 8,
        }}
      >
        <Btn variant="secondary" onClick={() => setShowAccomModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowAccomModal(false)}>Save Accommodation</Btn>
      </div>
    </Modal>
  );
}
