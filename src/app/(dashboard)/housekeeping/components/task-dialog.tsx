"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";
import { roomStatusList, staffList } from "../data";

interface TaskDialogProps {
  setShowTaskModal: (value: boolean) => void;
}

export function TaskDialog({ setShowTaskModal }: TaskDialogProps) {
  return (
    <Modal title="Create Cleaning Task" onClose={() => setShowTaskModal(false)}>
      <FormRow label="Accommodation" required>
        <Select
          options={roomStatusList.map((r) => r.accommodation)}
          placeholder="Select unit"
        />
      </FormRow>
      <FormRow label="Task Type" required>
        <Select
          options={[
            "Check-out Cleaning",
            "Stayover Cleaning",
            "Deep Cleaning",
            "Inspection",
          ]}
        />
      </FormRow>
      <FormRow label="Assign Staff" required>
        <Select
          options={staffList
            .filter((s) => s.status !== "Off Duty")
            .map((s) => s.name)}
          placeholder="Select staff"
        />
      </FormRow>
      <FormRow label="Priority" required>
        <Select options={["Low", "Medium", "High", "Urgent"]} />
      </FormRow>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <FormRow label="Due Date">
          <Input type="date" />
        </FormRow>
        <FormRow label="Due Time">
          <Input type="time" />
        </FormRow>
      </div>
      <FormRow label="Notes">
        <Input placeholder="Optional notes or checklist" />
      </FormRow>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 8,
        }}
      >
        <Btn variant="secondary" onClick={() => setShowTaskModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowTaskModal(false)}>Save Task</Btn>
      </div>
    </Modal>
  );
}
