"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  SectionDivider,
  FormRow,
  Input,
  Select,
  ActionBtn,
} from "@/components/ui";
import { equipmentList, maintenanceList } from "../data";

export function MaintenanceSection() {
  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 20,
        }}
      >
        <Btn>+ Report Damage</Btn>
      </div>
      <Card title="Maintenance List">
        <Table
          headers={[
            "Equipment",
            "Issue",
            "Reported Date",
            "Status",
            "Expected Completion",
            "Actions",
          ]}
          rows={maintenanceList.map((m) => [
            m.equipment,
            m.issue,
            m.reported,
            <StatusBadge status={m.status} />,
            m.expectedCompletion,
            <div style={{ display: "flex", gap: 6 }}>
              <ActionBtn label="Update" />
              <ActionBtn label="Mark Complete" color="#171717" />
            </div>,
          ])}
        />
      </Card>
      <SectionDivider label="Report Damage" />
      <Card>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 12,
          }}
        >
          <FormRow label="Equipment">
            <Select
              options={equipmentList.map((e) => e.name)}
              placeholder="Select equipment"
            />
          </FormRow>
          <FormRow label="Reported By">
            <Input placeholder="Staff name" />
          </FormRow>
          <FormRow label="Damage Description" required>
            <Input placeholder="Describe the damage" />
          </FormRow>
          <FormRow label="Estimated Repair Cost">
            <Input placeholder="₱0.00" />
          </FormRow>
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginTop: 8,
          }}
        >
          <Btn>Send to Maintenance</Btn>
        </div>
      </Card>
    </>
  );
}
