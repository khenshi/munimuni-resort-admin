"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  SectionDivider,
  ActionBtn,
} from "@/components/ui";
import { checkInForms } from "../data";

interface CheckInSectionProps {
  setShowCheckinModal: (value: boolean) => void;
}

export function CheckInSection({ setShowCheckinModal }: CheckInSectionProps) {
  return (
    <>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 20,
        }}
      >
        <Btn onClick={() => setShowCheckinModal(true)}>+ New Check-in Form</Btn>
      </div>
      <Card title="Check-in Forms">
        <Table
          headers={["Form ID", "Name", "Fields", "Last Modified", "Actions"]}
          rows={checkInForms.map((f) => [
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
      <SectionDivider label="Check-in Submissions Today" />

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
              <StatusBadge status="Completed" />,
              <ActionBtn label="View" />,
            ],

            [
              "Anna Lim",
              "Deluxe Room 5",
              "11:04 AM",
              <StatusBadge status="Completed" />,
              <ActionBtn label="View" />,
            ],

            [
              "Maria Santos",
              "Cottage A-3",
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
