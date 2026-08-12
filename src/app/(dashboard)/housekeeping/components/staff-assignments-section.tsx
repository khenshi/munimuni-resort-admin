"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  SectionDivider,
  FormRow,
  Select,
} from "@/components/ui";
import { roomStatusList, staffList } from "../data";

export function StaffAssignmentsSection() {
  return (
    <>
      <Card title="Housekeeping Staff">
        <Table
          headers={[
            "Staff Name",
            "Assigned Tasks",
            "Completed Today",
            "Status",
            "Actions",
          ]}
          rows={staffList.map((s) => [
            <span style={{ fontWeight: 500 }}>{s.name}</span>,
            s.assigned.toString(),
            s.completed.toString(),
            <StatusBadge status={s.status} />,
            <Btn size="sm" variant="secondary">
              Assign Task
            </Btn>,
          ])}
        />
      </Card>
      <SectionDivider label="Assign Staff" />
      <Card>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr 1fr auto",
            gap: 12,
            alignItems: "end",
          }}
        >
          <FormRow label="Select Staff">
            <Select
              options={staffList.map((s) => s.name)}
              placeholder="Choose staff"
            />
          </FormRow>
          <FormRow label="Select Accommodation">
            <Select
              options={roomStatusList.map((r) => r.accommodation)}
              placeholder="Choose unit"
            />
          </FormRow>
          <FormRow label="Task">
            <Select
              options={[
                "Check-out Cleaning",
                "Stayover Cleaning",
                "Deep Cleaning",
                "Inspection",
              ]}
            />
          </FormRow>
          <FormRow label="Priority">
            <Select options={["Low", "Medium", "High", "Urgent"]} />
          </FormRow>
          <Btn>Assign</Btn>
        </div>
      </Card>
      <SectionDivider label="Workload Overview" />
      <Card>
        <Table
          headers={[
            "Staff Name",
            "Assigned Rooms",
            "Tasks Completed",
            "Tasks Remaining",
          ]}
          rows={staffList.map((s) => [
            s.name,
            s.assigned.toString(),
            s.completed.toString(),
            (s.assigned - s.completed).toString(),
          ])}
        />
      </Card>
    </>
  );
}
