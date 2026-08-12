"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import { roomStatusList } from "../data";

interface MaintenanceDialogProps {
  setShowMaintenanceDialog: (value: boolean) => void;
}

export function MaintenanceDialog({
  setShowMaintenanceDialog,
}: MaintenanceDialogProps) {
  return (
    <Dialog
      title="Report Maintenance Issue"
      onClose={() => setShowMaintenanceDialog(false)}
    >
      <Field label="Accommodation" required>
        <Select
          options={roomStatusList.map((r) => r.accommodation)}
          placeholder="Select unit"
        />
      </Field>
      <Field label="Reported By" required>
        <Input placeholder="Your name" />
      </Field>
      <Field label="Issue Category" required>
        <Select
          options={[
            "Plumbing",
            "Electrical",
            "Furniture",
            "Air Conditioning",
            "Cleaning Equipment",
            "Other",
          ]}
        />
      </Field>
      <Field label="Description" required>
        <Input placeholder="Describe the issue in detail" />
      </Field>
      <Field label="Priority" required>
        <Select options={["Low", "Medium", "High", "Urgent"]} />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button
          variant="secondary"
          onClick={() => setShowMaintenanceDialog(false)}
        >
          Cancel
        </Button>
        <Button onClick={() => setShowMaintenanceDialog(false)}>
          Submit Request
        </Button>
      </div>
    </Dialog>
  );
}
