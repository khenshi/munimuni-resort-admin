"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface AddDialogProps {
  setShowAddModal: (value: boolean) => void;
}

export function AddDialog({ setShowAddModal }: AddDialogProps) {
  return (
    <Modal title="Add New Guest" onClose={() => setShowAddModal(false)}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <FormRow label="First Name" required>
          <Input placeholder="First name" />
        </FormRow>
        <FormRow label="Last Name" required>
          <Input placeholder="Last name" />
        </FormRow>
      </div>
      <FormRow label="Date of Birth">
        <Input type="date" />
      </FormRow>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <FormRow label="Gender">
          <Select options={["Male", "Female", "Other"]} />
        </FormRow>
        <FormRow label="Nationality">
          <Input placeholder="e.g. Filipino" />
        </FormRow>
      </div>
      <FormRow label="Contact Number" required>
        <Input placeholder="+63 9xx xxx xxxx" />
      </FormRow>
      <FormRow label="Email" required>
        <Input type="email" placeholder="email@example.com" />
      </FormRow>
      <FormRow label="Emergency Contact">
        <Input placeholder="Name and number" />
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
        <Btn onClick={() => setShowAddModal(false)}>Save Guest</Btn>
      </div>
    </Modal>
  );
}
