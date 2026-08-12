"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface AddDialogProps {
  setShowAddModal: (value: boolean) => void;
}

export function AddDialog({ setShowAddModal }: AddDialogProps) {
  return (
    <Modal title="Add New Item" onClose={() => setShowAddModal(false)}>
      <FormRow label="Item Name" required>
        <Input placeholder="e.g. Bed Linens (King)" />
      </FormRow>
      <FormRow label="Category" required>
        <Select
          options={[
            "Food & Beverages",
            "Cleaning Supplies",
            "Toiletries",
            "Office Supplies",
            "Maintenance Supplies",
            "Kitchen Supplies",
            "Pool Supplies",
            "Equipment Parts",
            "Others",
          ]}
        />
      </FormRow>
      <FormRow label="Description">
        <Input placeholder="Brief description" />
      </FormRow>
      <FormRow label="Unit" required>
        <Input placeholder="e.g. Piece, Set, Kg, Liter" />
      </FormRow>
      <div className="grid [grid-template-columns:1fr_1fr_1fr] [gap:12px]">
        <FormRow label="Initial Quantity">
          <Input type="number" placeholder="0" />
        </FormRow>
        <FormRow label="Min. Stock Level">
          <Input type="number" placeholder="0" />
        </FormRow>
        <FormRow label="Max. Stock Level">
          <Input type="number" placeholder="0" />
        </FormRow>
      </div>
      <div className="grid [grid-template-columns:1fr_1fr] [gap:12px]">
        <FormRow label="Unit Cost">
          <Input placeholder="₱0.00" />
        </FormRow>
        <FormRow label="Supplier">
          <Input placeholder="Supplier name" />
        </FormRow>
      </div>
      <FormRow label="Storage Location">
        <Input placeholder="e.g. Stockroom B, Shelf 3" />
      </FormRow>
      <div className="flex justify-end [gap:10px] [margin-top:8px]">
        <Btn variant="secondary" onClick={() => setShowAddModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowAddModal(false)}>Save Item</Btn>
      </div>
    </Modal>
  );
}
