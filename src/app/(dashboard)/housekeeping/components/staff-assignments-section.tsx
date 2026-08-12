import { Button, Table, Badge, Card, Field, Select } from "@/components/ui";
import { roomStatusList, staffList } from "../data";
import { statusTone } from "../status";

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
            <span className="font-medium">{s.name}</span>,
            s.assigned.toString(),
            s.completed.toString(),
            <Badge tone={statusTone(s.status)}>{s.status}</Badge>,
            <Button size="sm" variant="secondary">
              Assign Task
            </Button>,
          ])}
        />
      </Card>
      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Assign Staff
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>
      <Card>
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr_auto] gap-3 items-end">
          <Field label="Select Staff">
            <Select
              options={staffList.map((s) => s.name)}
              placeholder="Choose staff"
            />
          </Field>
          <Field label="Select Accommodation">
            <Select
              options={roomStatusList.map((r) => r.accommodation)}
              placeholder="Choose unit"
            />
          </Field>
          <Field label="Task">
            <Select
              options={[
                "Check-out Cleaning",
                "Stayover Cleaning",
                "Deep Cleaning",
                "Inspection",
              ]}
            />
          </Field>
          <Field label="Priority">
            <Select options={["Low", "Medium", "High", "Urgent"]} />
          </Field>
          <Button>Assign</Button>
        </div>
      </Card>
      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Workload Overview
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>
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
