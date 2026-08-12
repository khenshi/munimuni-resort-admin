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
      <div className="flex [gap:10px] [margin-bottom:20px] flex-wrap">
        <Input
          placeholder="Search by name, email, contact..."
          className="[max-width:300px]"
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
            <span className="font-mono [font-size:12px]">{g.id}</span>,
            <span className="font-medium">{g.name}</span>,
            g.contact,
            g.email,
            g.nationality,
            <span className="font-mono [font-size:12px] bg-border-soft [padding:2px_8px] [border-radius:4px]">
              {g.bookings}
            </span>,
            <StatusBadge status={g.status} />,
            <div className="flex [gap:8px]">
              <ActionBtn label="Profile" onClick={() => setSelectedGuest(i)} />

              <ActionBtn label="Edit" tone="muted" />
              <ActionBtn label="History" tone="muted" />
            </div>,
          ])}
          onRowClick={setSelectedGuest}
        />
      </Card>
    </>
  );
}
