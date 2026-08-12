import { Button, Table, Card, Field, Input, Select } from "@/components/ui";
import { employees } from "../data";

export function WorkScheduleSection() {
  return (
    <>
      <Card title="Shift Schedule">
        <Table
          headers={[
            "Employee",
            "Department",
            "Shift",
            "Start Time",
            "End Time",
            "Rest Day",
            "Actions",
          ]}
          rows={[
            [
              "Rosa Dela Cruz",
              "Housekeeping",
              "Morning",
              "7:00 AM",
              "3:00 PM",
              "Sunday",
              <Button variant="link">Edit</Button>,
            ],

            [
              "Ana Reyes",
              "Housekeeping",
              "Morning",
              "7:00 AM",
              "3:00 PM",
              "Wednesday",
              <Button variant="link">Edit</Button>,
            ],

            [
              "Jose Bautista",
              "Maintenance",
              "Morning",
              "8:00 AM",
              "5:00 PM",
              "Sunday",
              <Button variant="link">Edit</Button>,
            ],

            [
              "Carmen Santos",
              "Front Desk",
              "Morning",
              "7:00 AM",
              "3:00 PM",
              "Tuesday",
              <Button variant="link">Edit</Button>,
            ],

            [
              "Diana Torres",
              "Front Desk",
              "Morning",
              "7:00 AM",
              "3:00 PM",
              "Monday",
              <Button variant="link">Edit</Button>,
            ],

            [
              "Peter Gonzales",
              "Security",
              "Night",
              "11:00 PM",
              "7:00 AM",
              "Saturday",
              <Button variant="link">Edit</Button>,
            ],
          ]}
        />
      </Card>
      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Add / Update Schedule
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>
      <Card>
        <div className="grid grid-cols-[1fr_1fr_1fr_1fr_1fr_auto] gap-3 items-end">
          <Field label="Employee">
            <Select
              options={employees.map((e) => e.name)}
              placeholder="Select employee"
            />
          </Field>
          <Field label="Shift">
            <Select
              options={[
                "Morning (7AM–3PM)",
                "Afternoon (3PM–11PM)",
                "Night (11PM–7AM)",
              ]}
            />
          </Field>
          <Field label="Start Time">
            <Input type="time" />
          </Field>
          <Field label="End Time">
            <Input type="time" />
          </Field>
          <Field label="Rest Day">
            <Select
              options={[
                "Sunday",
                "Monday",
                "Tuesday",
                "Wednesday",
                "Thursday",
                "Friday",
                "Saturday",
              ]}
            />
          </Field>
          <Button>Save</Button>
        </div>
      </Card>
    </>
  );
}
