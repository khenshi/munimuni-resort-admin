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
      <div className="grid [grid-template-columns:1fr_1fr] [gap:12px]">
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
      <div className="flex justify-end [gap:10px] [margin-top:8px]">
        <Btn variant="secondary" onClick={() => setShowAddEquipModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowAddEquipModal(false)}>Save Equipment</Btn>
      </div>
    </Modal>
  );
}
