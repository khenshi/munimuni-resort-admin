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
      <div className="grid [grid-template-columns:1fr_1fr] [gap:12px]">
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
      <div className="flex justify-end [gap:10px] [margin-top:8px]">
        <Btn variant="secondary" onClick={() => setShowTaskModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowTaskModal(false)}>Save Task</Btn>
      </div>
    </Modal>
  );
}
