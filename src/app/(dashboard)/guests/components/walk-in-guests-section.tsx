"use client";

import { Button, Table, Badge, Card } from "@/components/ui";
import { statusTone } from "../status";

interface WalkInGuestsSectionProps {
  setShowWalkinDialog: (value: boolean) => void;
}

export function WalkInGuestsSection({
  setShowWalkinDialog,
}: WalkInGuestsSectionProps) {
  return (
    <>
      <div className="flex justify-end mb-5">
        <Button onClick={() => setShowWalkinDialog(true)}>
          + Register Walk-in Guest
        </Button>
      </div>
      <Card title="Walk-in Guest List">
        <Table
          headers={[
            "Guest Name",
            "Booking ID",
            "Arrival Date",
            "Accommodation",
            "Status",
            "Actions",
          ]}
          rows={[
            [
              "Pedro Alvarez",
              "WI-2024-0045",
              "Aug 3, 2024",
              "Deluxe Room 3",
              <Badge tone={statusTone("In-House")}>In-House</Badge>,
              <div className="flex gap-2">
                <Button variant="link">View</Button>
                <Button variant="link" className="text-muted-foreground">
                  Edit
                </Button>
              </div>,
            ],

            [
              "Tina Ocampo",
              "WI-2024-0044",
              "Aug 1, 2024",
              "Glamping Tent 2",
              <Badge tone={statusTone("Checked Out")}>Checked Out</Badge>,
              <div className="flex gap-2">
                <Button variant="link">View</Button>
                <Button variant="link" className="text-muted-foreground">
                  Edit
                </Button>
              </div>,
            ],
          ]}
        />
      </Card>
    </>
  );
}
