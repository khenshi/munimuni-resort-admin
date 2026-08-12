"use client";

import { Btn, Modal, FormRow, Input, Select } from "@/components/ui";
import { employees } from "../data";

interface AttendanceDialogProps {
  setShowAttendanceModal: (value: boolean) => void;
}

export function AttendanceDialog({
  setShowAttendanceModal,
}: AttendanceDialogProps) {
  return (
    <Modal
      title="Record Attendance"
      onClose={() => setShowAttendanceModal(false)}
    >
      <FormRow label="Employee" required>
        <Select
          options={employees.map((e) => e.name)}
          placeholder="Select employee"
        />
      </FormRow>
      <FormRow label="Date" required>
        <Input type="date" />
      </FormRow>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <FormRow label="Time In">
          <Input type="time" />
        </FormRow>
        <FormRow label="Time Out">
          <Input type="time" />
        </FormRow>
      </div>
      <FormRow label="Notes">
        <Input placeholder="Optional notes (late, early departure, etc.)" />
      </FormRow>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 10,
          marginTop: 8,
        }}
      >
        <Btn variant="secondary" onClick={() => setShowAttendanceModal(false)}>
          Cancel
        </Btn>
        <Btn onClick={() => setShowAttendanceModal(false)}>Save Attendance</Btn>
      </div>
    </Modal>
  );
}
