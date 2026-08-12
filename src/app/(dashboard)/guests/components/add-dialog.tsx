"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface AddDialogProps {
  setShowAddModal: (value: boolean) => void;
}

export function AddDialog({ setShowAddModal }: AddDialogProps) {
  return (
    <Modal title="Add New Guest" onClose={() => setShowAddModal(false)}>
      <div className="grid [grid-template-columns:1fr_1fr] [gap:12px]">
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
      <div className="grid [grid-template-columns:1fr_1fr] [gap:12px]">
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
      <div className="flex justify-end [gap:10px] [margin-top:8px]">
        <Btn variant="secondary" onClick={() => setShowAddModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowAddModal(false)}>Save Guest</Btn>
      </div>
    </Modal>
  );
}
