"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";

interface CheckinDialogProps {
  setShowCheckinModal: (value: boolean) => void;
}

export function CheckinDialog({ setShowCheckinModal }: CheckinDialogProps) {
  return (
    <Modal title="Process Check-in" onClose={() => setShowCheckinModal(false)}>
      <FormRow label="Booking ID or Guest Name" required>
        <Input placeholder="Search booking..." />
      </FormRow>
      <div className="bg-primary-soft [border-radius:8px] [padding:12px_16px] [margin-bottom:16px]">
        <p className="[margin:0px] [font-size:13px] text-primary font-medium">
          BK-2024-0891 — Maria Santos · Cottage A-3 · Aug 3–5
        </p>
      </div>
      <FormRow label="Number of Guests Present">
        <Input type="number" placeholder="2" />
      </FormRow>
      <FormRow label="ID Verified">
        <Select options={["Yes", "No"]} />
      </FormRow>
      <FormRow label="Notes">
        <Input placeholder="Any special notes..." />
      </FormRow>
      <div className="flex justify-end [gap:10px] [margin-top:8px]">
        <Btn variant="secondary" onClick={() => setShowCheckinModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowCheckinModal(false)}>Confirm Check-in</Btn>
      </div>
    </Modal>
  );
}
