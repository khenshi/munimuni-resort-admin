"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface AddDialogProps {
  setShowAddModal: (value: boolean) => void;
}

export function AddDialog({ setShowAddModal }: AddDialogProps) {
  return (
    <Modal title="Add New Employee" onClose={() => setShowAddModal(false)}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <FormRow label="First Name" required>
          <Input placeholder="First name" />
        </FormRow>
        <FormRow label="Last Name" required>
          <Input placeholder="Last name" />
        </FormRow>
        <FormRow label="Date of Birth">
          <Input type="date" />
        </FormRow>
        <FormRow label="Gender">
          <Select options={["Male", "Female", "Other"]} />
        </FormRow>
      </div>
      <FormRow label="Address">
        <Input placeholder="Home address" />
      </FormRow>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <FormRow label="Contact Number" required>
          <Input placeholder="+63 9xx xxx xxxx" />
        </FormRow>
        <FormRow label="Email">
          <Input type="email" placeholder="email@example.com" />
        </FormRow>
      </div>
      <FormRow label="Emergency Contact">
        <Input placeholder="Name and number" />
      </FormRow>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <FormRow label="Position" required>
          <Input placeholder="e.g. Housekeeping Staff" />
        </FormRow>
        <FormRow label="Department" required>
          <Select
            options={[
              "Front Desk",
              "Housekeeping",
              "Maintenance",
              "Administration",
              "Security",
              "Others",
            ]}
          />
        </FormRow>
        <FormRow label="Hire Date" required>
          <Input type="date" />
        </FormRow>
        <FormRow label="Salary">
          <Input placeholder="₱0.00 / month" />
        </FormRow>
      </div>
      <FormRow label="Employment Type">
        <Select options={["Full-Time", "Part-Time", "Contract"]} />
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
        <Btn onClick={() => setShowAddModal(false)}>Save Employee</Btn>
      </div>
    </Modal>
  );
}
