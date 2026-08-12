"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";
import { inventoryList } from "../data";

interface StockOutDialogProps {
  setShowStockOutModal: (value: boolean) => void;
}

export function StockOutDialog({ setShowStockOutModal }: StockOutDialogProps) {
  return (
    <Modal title="Stock Out" onClose={() => setShowStockOutModal(false)}>
      <FormRow label="Item" required>
        <Select
          options={inventoryList.map((i) => i.name)}
          placeholder="Select item"
        />
      </FormRow>
      <FormRow label="Quantity" required>
        <Input type="number" placeholder="0" />
      </FormRow>
      <FormRow label="Purpose" required>
        <Select
          options={[
            "Guest Use",
            "Housekeeping",
            "Maintenance",
            "Kitchen",
            "Office",
            "Damaged",
            "Other",
          ]}
        />
      </FormRow>
      <FormRow label="Issued To">
        <Input placeholder="Staff name or department" />
      </FormRow>
      <FormRow label="Date">
        <Input type="date" />
      </FormRow>
      <FormRow label="Notes">
        <Input placeholder="Optional notes" />
      </FormRow>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 8,
        }}
      >
        <Btn variant="secondary" onClick={() => setShowStockOutModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowStockOutModal(false)}>Confirm Stock Out</Btn>
      </div>
    </Modal>
  );
}
