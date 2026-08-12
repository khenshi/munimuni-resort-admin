"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface AddEquipDialogProps {
  setShowAddEquipModal: (value: boolean) => void;
}

export function AddEquipDialog({ setShowAddEquipModal }: AddEquipDialogProps) {
  return (
    <Modal title="Add Equipment" onClose={() => setShowAddEquipModal(false)}>
      <FormRow label="Equipment Name" required>
        <Input placeholder="e.g. Snorkeling Gear Set" />
      </FormRow>
      <FormRow label="Category" required>
        <Select
          options={[
            "Kayaks",
            "Paddle Boards",
            "Life Jackets",
            "Snorkeling Gear",
            "Beach Umbrellas",
            "Tables & Chairs",
            "Tents",
            "Other",
          ]}
        />
      </FormRow>
      <FormRow label="Description">
        <Input placeholder="Brief description" />
      </FormRow>
      <FormRow label="Total Quantity" required>
        <Input type="number" placeholder="1" />
      </FormRow>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <FormRow label="Rental Price (Per Hour)">
          <Input placeholder="₱0.00" />
        </FormRow>
        <FormRow label="Rental Price (Per Day)">
          <Input placeholder="₱0.00" />
        </FormRow>
      </div>
      <FormRow label="Deposit Required">
        <Input placeholder="₱0.00 (0 = no deposit)" />
      </FormRow>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 8,
        }}
      >
        <Btn variant="secondary" onClick={() => setShowAddEquipModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowAddEquipModal(false)}>Save Equipment</Btn>
      </div>
    </Modal>
  );
}
