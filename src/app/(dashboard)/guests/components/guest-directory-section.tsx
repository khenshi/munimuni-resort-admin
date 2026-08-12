"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  Input,
  Select,
  ActionBtn,
} from "@/components/ui";
import { guestDirectory } from "../data";

interface GuestDirectorySectionProps {
  setSelectedGuest: (value: number | null) => void;
}

export function GuestDirectorySection({
  setSelectedGuest,
}: GuestDirectorySectionProps) {
  return (
    <>
      <div
        style={{
          display: "flex",
          gap: 10,
          marginBottom: 20,
          flexWrap: "wrap",
        }}
      >
        <Input
          placeholder="Search by name, email, contact..."
          style={{ maxWidth: 300 }}
        />

        <Select
          options={[
            "All Statuses",
            "In-House",
            "Upcoming",
            "Checked Out",
            "Cancelled",
          ]}
        />

        <Btn variant="secondary">Export Guest List</Btn>
      </div>
      <Card>
        <Table
          headers={[
            "Guest ID",
            "Full Name",
            "Contact",
            "Email",
            "Nationality",
            "Bookings",
            "Status",
            "Actions",
          ]}
          rows={guestDirectory.map((g, i) => [
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
              {g.id}
            </span>,
            <span style={{ fontWeight: 500 }}>{g.name}</span>,
            g.contact,
            g.email,
            g.nationality,
            <span
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: 12,
                background: "#efebe4",
                padding: "2px 8px",
                borderRadius: 4,
              }}
            >
              {g.bookings}
            </span>,
            <StatusBadge status={g.status} />,
            <div style={{ display: "flex", gap: 8 }}>
              <ActionBtn label="Profile" onClick={() => setSelectedGuest(i)} />

              <ActionBtn label="Edit" color="#737373" />
              <ActionBtn label="History" color="#737373" />
            </div>,
          ])}
          onRowClick={setSelectedGuest}
        />
      </Card>
    </>
  );
}
