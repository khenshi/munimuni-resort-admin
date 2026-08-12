"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";
import { equipmentList } from "../data";

interface RentalDialogProps {
  setShowRentalModal: (value: boolean) => void;
}

export function RentalDialog({ setShowRentalModal }: RentalDialogProps) {
  return (
    <Modal title="Create New Rental" onClose={() => setShowRentalModal(false)}>
      <FormRow label="Select Guest" required>
        <Input placeholder="Search guest or booking..." />
      </FormRow>
      <FormRow label="Link to Booking (Optional)">
        <Input placeholder="Booking ID" />
      </FormRow>
      <FormRow label="Equipment" required>
        <Select
          options={equipmentList.map((e) => e.name)}
          placeholder="Select equipment"
        />
      </FormRow>
      <div className="grid [grid-template-columns:1fr_1fr] [gap:12px]">
        <FormRow label="Quantity" required>
          <Input type="number" placeholder="1" />
        </FormRow>
        <FormRow label="Rental Fee">
          <Input placeholder="₱0.00" />
        </FormRow>
      </div>
      <div className="grid [grid-template-columns:1fr_1fr] [gap:12px]">
        <FormRow label="Rental Date" required>
          <Input type="date" />
        </FormRow>
        <FormRow label="Expected Return" required>
          <Input type="datetime-local" />
        </FormRow>
      </div>
      <FormRow label="Deposit Amount">
        <Input placeholder="₱0.00" />
      </FormRow>
      <FormRow label="Notes">
        <Input placeholder="Optional notes" />
      </FormRow>
      <div className="flex justify-end [gap:10px] [margin-top:8px]">
        <Btn variant="secondary" onClick={() => setShowRentalModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowRentalModal(false)}>Confirm Rental</Btn>
      </div>
    </Modal>
  );
}
