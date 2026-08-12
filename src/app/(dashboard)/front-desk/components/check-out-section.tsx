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
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 20,
        }}
      >
        <Btn onClick={() => setShowCheckoutModal(true)}>
          + New Check-out Form
        </Btn>
      </div>
      <Card title="Check-out Forms">
        <Table
          headers={["Form ID", "Name", "Fields", "Last Modified", "Actions"]}
          rows={checkOutForms.map((f) => [
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
              {f.id}
            </span>,
            f.name,
            f.fields.toString(),
            f.lastModified,
            <div style={{ display: "flex", gap: 10 }}>
              <ActionBtn label="View Forms" />
              <ActionBtn label="Edit" color="#737373" />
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
