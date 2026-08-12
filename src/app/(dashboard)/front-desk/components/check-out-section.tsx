"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  SectionDivider,
  ActionBtn,
} from "@/components/ui";
import { checkOutForms } from "../data";

interface CheckOutSectionProps {
  setShowCheckoutModal: (value: boolean) => void;
}

export function CheckOutSection({
  setShowCheckoutModal,
}: CheckOutSectionProps) {
  return (
    <>
      <div className="flex justify-end [margin-bottom:20px]">
        <Btn onClick={() => setShowCheckoutModal(true)}>
          + New Check-out Form
        </Btn>
      </div>
      <Card title="Check-out Forms">
        <Table
          headers={["Form ID", "Name", "Fields", "Last Modified", "Actions"]}
          rows={checkOutForms.map((f) => [
            <span className="font-mono [font-size:12px]">{f.id}</span>,
            f.name,
            f.fields.toString(),
            f.lastModified,
            <div className="flex [gap:10px]">
              <ActionBtn label="View Forms" />
              <ActionBtn label="Edit" tone="muted" />
            </div>,
          ])}
        />
      </Card>
      <SectionDivider label="Check-out Submissions Today" />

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
              <StatusBadge status="Completed" />,
              <ActionBtn label="View" />,
            ],

            [
              "Ricardo Bautista",
              "Deluxe Room 3",
              "—",
              <StatusBadge status="Pending" />,
              <ActionBtn label="Send Form" />,
            ],
          ]}
        />
      </Card>
    </>
  );
}
