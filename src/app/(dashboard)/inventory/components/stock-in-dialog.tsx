"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";
import { inventoryList } from "../data";

interface StockInDialogProps {
  setShowStockInModal: (value: boolean) => void;
}

export function StockInDialog({ setShowStockInModal }: StockInDialogProps) {
  return (
    <Modal title="Stock In" onClose={() => setShowStockInModal(false)}>
      <FormRow label="Item" required>
        <Select
          options={inventoryList.map((i) => i.name)}
          placeholder="Select item"
        />
      </FormRow>
      <div className="grid [grid-template-columns:1fr_1fr] [gap:12px]">
        <FormRow label="Quantity" required>
          <Input type="number" placeholder="0" />
        </FormRow>
        <FormRow label="Supplier">
          <Input placeholder="Supplier name" />
        </FormRow>
      </div>
      <div className="grid [grid-template-columns:1fr_1fr] [gap:12px]">
        <FormRow label="Purchase Cost">
          <Input placeholder="₱0.00" />
        </FormRow>
        <FormRow label="Invoice Number">
          <Input placeholder="Invoice #" />
        </FormRow>
      </div>
      <FormRow label="Date Received" required>
        <Input type="date" />
      </FormRow>
      <FormRow label="Received By">
        <Input placeholder="Staff name" />
      </FormRow>
      <FormRow label="Notes">
        <Input placeholder="Optional notes" />
      </FormRow>
      <div className="flex justify-end [gap:10px] [margin-top:8px]">
        <Btn variant="secondary" onClick={() => setShowStockInModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowStockInModal(false)}>Confirm Stock In</Btn>
      </div>
    </Modal>
  );
}
