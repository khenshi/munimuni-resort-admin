"use client";

import { Button, Table, Badge, Card } from "@/components/ui";
import { checkOutForms } from "../data";
import { statusTone } from "../status";

interface CheckOutSectionProps {
  setShowCheckoutDialog: (value: boolean) => void;
}

export function CheckOutSection({
  setShowCheckoutDialog,
}: CheckOutSectionProps) {
  return (
    <>
      <div className="flex justify-end mb-5">
        <Button onClick={() => setShowCheckoutDialog(true)}>
          + New Check-out Form
        </Button>
      </div>
      <Card title="Check-out Forms">
        <Table
          headers={["Form ID", "Name", "Fields", "Last Modified", "Actions"]}
          rows={checkOutForms.map((f) => [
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
          Check-out Submissions Today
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
              "The Cruz Family",
              "Cottage A-2",
              "10:47 AM",
              <Badge tone={statusTone("Completed")}>Completed</Badge>,
              <Button variant="link">View</Button>,
            ],

            [
              "Ricardo Bautista",
              "Deluxe Room 3",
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
