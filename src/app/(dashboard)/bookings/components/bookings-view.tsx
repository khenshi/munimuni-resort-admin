"use client";

import { useState } from "react";
import { Button, Card, EmptyState, PageHeader, Tabs } from "@/components/ui";
import { AddReservationDialog } from "./add-reservation-dialog";

const sections = [
  [
    "Reservations",
    "Online, administrative, overnight, day-tour, cancellation, and walk-in reservations will appear here after booking integration.",
  ],
  [
    "Accommodations & Rates",
    "Contract-backed accommodation availability and rates will appear here after catalog integration.",
  ],
  [
    "Add-ons & Packages",
    "Available packages and reservation add-ons will appear here after package integration.",
  ],
  [
    "Payment Status",
    "Reservation payment initiation and status will appear here after payment integration.",
  ],
  [
    "Communications",
    "Reservation messages and delivery history will appear here after communications integration.",
  ],
] as const;

export function BookingsView() {
  const [active, setActive] = useState<string>(sections[0][0]);
  const [showDialog, setShowDialog] = useState(false);
  const section = sections.find(([label]) => label === active) ?? sections[0];

  return (
    <div>
      <PageHeader title="Reservations">
        <Button onClick={() => setShowDialog(true)}>Add reservation</Button>
      </PageHeader>
      <Tabs
        tabs={sections.map(([label]) => label)}
        active={active}
        onChange={setActive}
        ariaLabel="Reservation sections"
      />
      <Card>
        <EmptyState
          title={`${section[0]} is not connected yet`}
          description={section[1]}
        />
      </Card>
      {showDialog && (
        <AddReservationDialog onClose={() => setShowDialog(false)} />
      )}
    </div>
  );
}
