import {
  Button,
  Table,
  Badge,
  Card,
  Field,
  Input,
  Select,
} from "@/components/ui";
import { equipmentList, maintenanceList } from "../data";
import { statusTone } from "../status";

export function MaintenanceSection() {
  return (
    <>
      <div className="flex justify-end mb-5">
        <Button>+ Report Damage</Button>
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
            <Badge tone={statusTone(m.status)}>{m.status}</Badge>,
            m.expectedCompletion,
            <div className="flex gap-1.5">
              <Button variant="link">Update</Button>
              <Button variant="link" className="text-status-neutral">
                Mark Complete
              </Button>
            </div>,
          ])}
        />
      </Card>
      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Report Damage
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>
      <Card>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Equipment">
            <Select
              options={equipmentList.map((e) => e.name)}
              placeholder="Select equipment"
            />
          </Field>
          <Field label="Reported By">
            <Input placeholder="Staff name" />
          </Field>
          <Field label="Damage Description" required>
            <Input placeholder="Describe the damage" />
          </Field>
          <Field label="Estimated Repair Cost">
            <Input placeholder="₱0.00" />
          </Field>
        </div>
        <div className="flex justify-end mt-2">
          <Button>Send to Maintenance</Button>
        </div>
      </Card>
    </>
  );
}
