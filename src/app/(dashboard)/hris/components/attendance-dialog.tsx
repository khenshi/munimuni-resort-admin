"use client";

import { Button, Dialog, Field, Input, Select } from "@/components/ui";
import { employees } from "../data";

interface AttendanceDialogProps {
  setShowAttendanceDialog: (value: boolean) => void;
}

export function AttendanceDialog({
  setShowAttendanceDialog,
}: AttendanceDialogProps) {
  return (
    <Dialog
      title="Record Attendance"
      onClose={() => setShowAttendanceDialog(false)}
    >
      <Field label="Employee" required>
        <Select
          options={employees.map((e) => e.name)}
          placeholder="Select employee"
        />
      </Field>
      <Field label="Date" required>
        <Input type="date" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Time In">
          <Input type="time" />
        </Field>
        <Field label="Time Out">
          <Input type="time" />
        </Field>
      </div>
      <Field label="Notes">
        <Input placeholder="Optional notes (late, early departure, etc.)" />
      </Field>
      <div className="flex justify-end gap-2.5 mt-2">
        <Button
          variant="secondary"
          onClick={() => setShowAttendanceDialog(false)}
        >
          Cancel
        </Button>
        <Button onClick={() => setShowAttendanceDialog(false)}>
          Save Attendance
        </Button>
      </div>
    </Dialog>
  );
}
