"use client";

import {
  Btn,
  Table,
  Card,
  SectionDivider,
  FormRow,
  Input,
  Select,
  ActionBtn,
} from "@/components/ui";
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
              <ActionBtn label="Edit" />,
            ],

            [
              "Ana Reyes",
              "Housekeeping",
              "Morning",
              "7:00 AM",
              "3:00 PM",
              "Wednesday",
              <ActionBtn label="Edit" />,
            ],

            [
              "Jose Bautista",
              "Maintenance",
              "Morning",
              "8:00 AM",
              "5:00 PM",
              "Sunday",
              <ActionBtn label="Edit" />,
            ],

            [
              "Carmen Santos",
              "Front Desk",
              "Morning",
              "7:00 AM",
              "3:00 PM",
              "Tuesday",
              <ActionBtn label="Edit" />,
            ],

            [
              "Diana Torres",
              "Front Desk",
              "Morning",
              "7:00 AM",
              "3:00 PM",
              "Monday",
              <ActionBtn label="Edit" />,
            ],

            [
              "Peter Gonzales",
              "Security",
              "Night",
              "11:00 PM",
              "7:00 AM",
              "Saturday",
              <ActionBtn label="Edit" />,
            ],
          ]}
        />
      </Card>
      <SectionDivider label="Add / Update Schedule" />
      <Card>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr 1fr 1fr 1fr auto",
            gap: 12,
            alignItems: "end",
          }}
        >
          <FormRow label="Employee">
            <Select
              options={employees.map((e) => e.name)}
              placeholder="Select employee"
            />
          </FormRow>
          <FormRow label="Shift">
            <Select
              options={[
                "Morning (7AM–3PM)",
                "Afternoon (3PM–11PM)",
                "Night (11PM–7AM)",
              ]}
            />
          </FormRow>
          <FormRow label="Start Time">
            <Input type="time" />
          </FormRow>
          <FormRow label="End Time">
            <Input type="time" />
          </FormRow>
          <FormRow label="Rest Day">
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
          </FormRow>
          <Btn>Save</Btn>
        </div>
      </Card>
    </>
  );
}
