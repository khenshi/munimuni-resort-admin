"use client";

import { Btn, Table, StatusBadge, Card, ActionBtn } from "@/components/ui";

interface WalkInGuestsSectionProps {
  setShowWalkinModal: (value: boolean) => void;
}

export function WalkInGuestsSection({
  setShowWalkinModal,
}: WalkInGuestsSectionProps) {
  return (
    <>
      <div className="flex justify-end [margin-bottom:20px]">
        <Btn onClick={() => setShowWalkinModal(true)}>
          + Register Walk-in Guest
        </Btn>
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
              <StatusBadge status="In-House" />,
              <div className="flex [gap:8px]">
                <ActionBtn label="View" />
                <ActionBtn label="Edit" tone="muted" />
              </div>,
            ],

            [
              "Tina Ocampo",
              "WI-2024-0044",
              "Aug 1, 2024",
              "Glamping Tent 2",
              <StatusBadge status="Checked Out" />,
              <div className="flex [gap:8px]">
                <ActionBtn label="View" />
                <ActionBtn label="Edit" tone="muted" />
              </div>,
            ],
          ]}
        />
      </Card>
    </>
  );
}
