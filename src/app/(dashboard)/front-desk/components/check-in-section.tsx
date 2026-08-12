"use client";

import { Button, Table, Badge, Card } from "@/components/ui";
import { checkInForms } from "../data";
import { statusTone } from "../status";

interface CheckInSectionProps {
  setShowCheckinDialog: (value: boolean) => void;
}

export function CheckInSection({ setShowCheckinDialog }: CheckInSectionProps) {
  return (
    <>
      <div className="flex justify-end mb-5">
        <Button onClick={() => setShowCheckinDialog(true)}>
          + New Check-in Form
        </Button>
      </div>
      <Card title="Check-in Forms">
        <Table
          headers={["Form ID", "Name", "Fields", "Last Modified", "Actions"]}
          rows={checkInForms.map((f) => [
            <span className="font-mono text-xs">{f.id}</span>,
            f.name,
            f.fields.toString(),
            f.lastModified,
            <div className="flex gap-2.5">
              <Button variant="link">View Forms</Button>
              <Button variant="link" className="text-muted-foreground">
                Edit
              </Button>
            </div>,
          ])}
        />
      </Card>
      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Check-in Submissions Today
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>

      <Card>
        <Table
          headers={[
            "Guest",
            "Accommodation",
            "Submitted At",
            "Status",
            "Actions",
          ]}
          rows={[
            [
              "James Reyes",
              "Beach Villa 2",
              "8:23 AM",
              <Badge tone={statusTone("Completed")}>Completed</Badge>,
              <Button variant="link">View</Button>,
            ],

            [
              "Anna Lim",
              "Deluxe Room 5",
              "11:04 AM",
              <Badge tone={statusTone("Completed")}>Completed</Badge>,
              <Button variant="link">View</Button>,
            ],

            [
              "Maria Santos",
              "Cottage A-3",
              "—",
              <Badge tone={statusTone("Pending")}>Pending</Badge>,
              <Button variant="link">Send Form</Button>,
            ],
          ]}
        />
      </Card>
    </>
  );
}
