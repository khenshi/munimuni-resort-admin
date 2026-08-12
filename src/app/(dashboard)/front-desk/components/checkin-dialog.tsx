"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";

interface CheckinDialogProps {
  setShowCheckinDialog: (value: boolean) => void;
}

export function CheckinDialog({ setShowCheckinDialog }: CheckinDialogProps) {
  return (
    <Dialog
      title="Process Check-in"
      onClose={() => setShowCheckinDialog(false)}
    >
      <Field label="Booking ID or Guest Name" required>
        <Input placeholder="Search booking..." />
      </Field>
      <div className="bg-primary-soft rounded-lg px-4 py-3 mb-4">
        <p className="m-0 text-[13px] text-primary font-medium">
          BK-2024-0891 — Maria Santos · Cottage A-3 · Aug 3–5
        </p>
      </div>
      <Field label="Number of Guests Present">
        <Input type="number" placeholder="2" />
      </Field>
      <Field label="ID Verified">
        <Select options={["Yes", "No"]} />
      </Field>
      <Field label="Notes">
        <Input placeholder="Any special notes..." />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button variant="secondary" onClick={() => setShowCheckinDialog(false)}>
          Cancel
        </Button>
        <Button onClick={() => setShowCheckinDialog(false)}>
          Confirm Check-in
        </Button>
      </div>
    </Dialog>
  );
}
