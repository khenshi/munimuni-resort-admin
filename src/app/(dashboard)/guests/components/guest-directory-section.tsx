"use client";

import { Button, Table, Badge, Card, Input, Select } from "@/components/ui";
import { guestDirectory } from "../data";
import { statusTone } from "../status";

interface GuestDirectorySectionProps {
  setSelectedGuest: (value: number | null) => void;
}

export function GuestDirectorySection({
  setSelectedGuest,
}: GuestDirectorySectionProps) {
  return (
    <>
      <div className="flex gap-2.5 mb-5 flex-wrap">
        <Input
          placeholder="Search by name, email, contact..."
          className="max-w-[300px]"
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

        <Button variant="secondary">Export Guest List</Button>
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
            <span className="font-mono text-xs">{g.id}</span>,
            <span className="font-medium">{g.name}</span>,
            g.contact,
            g.email,
            g.nationality,
            <span className="font-mono text-xs bg-border-soft px-2 py-0.5 rounded">
              {g.bookings}
            </span>,
            <Badge tone={statusTone(g.status)}>{g.status}</Badge>,
            <div className="flex gap-2">
              <Button variant="link" onClick={() => setSelectedGuest(i)}>
                Profile
              </Button>

              <Button variant="link" className="text-muted-foreground">
                Edit
              </Button>
              <Button variant="link" className="text-muted-foreground">
                History
              </Button>
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
