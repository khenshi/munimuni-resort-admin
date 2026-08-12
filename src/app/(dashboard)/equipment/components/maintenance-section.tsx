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
      <div className="flex justify-end [margin-bottom:20px]">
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
            <div className="flex [gap:6px]">
              <ActionBtn label="Update" />
              <ActionBtn label="Mark Complete" tone="neutral" />
            </div>,
          ])}
        />
      </Card>
      <SectionDivider label="Report Damage" />
      <Card>
        <div className="grid [grid-template-columns:1fr_1fr] [gap:12px]">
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
        <div className="flex justify-end [margin-top:8px]">
          <Btn>Send to Maintenance</Btn>
        </div>
      </Card>
    </>
  );
}
