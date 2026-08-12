"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";
import { roomStatusList } from "../data";

interface MaintenanceDialogProps {
  setShowMaintenanceModal: (value: boolean) => void;
}

export function MaintenanceDialog({
  setShowMaintenanceModal,
}: MaintenanceDialogProps) {
  return (
    <Modal
      title="Report Maintenance Issue"
      onClose={() => setShowMaintenanceModal(false)}
    >
      <FormRow label="Accommodation" required>
        <Select
          options={roomStatusList.map((r) => r.accommodation)}
          placeholder="Select unit"
        />
      </FormRow>
      <FormRow label="Reported By" required>
        <Input placeholder="Your name" />
      </FormRow>
      <FormRow label="Issue Category" required>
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
      </FormRow>
      <FormRow label="Description" required>
        <Input placeholder="Describe the issue in detail" />
      </FormRow>
      <FormRow label="Priority" required>
        <Select options={["Low", "Medium", "High", "Urgent"]} />
      </FormRow>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 8,
        }}
      >
        <Btn variant="secondary" onClick={() => setShowMaintenanceModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowMaintenanceModal(false)}>Submit Request</Btn>
      </div>
    </Modal>
  );
}
