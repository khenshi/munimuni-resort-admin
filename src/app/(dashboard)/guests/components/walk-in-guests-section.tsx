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
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginBottom: 20,
        }}
      >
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
              <div style={{ display: "flex", gap: 8 }}>
                <ActionBtn label="View" />
                <ActionBtn label="Edit" color="#737373" />
              </div>,
            ],

            [
              "Tina Ocampo",
              "WI-2024-0044",
              "Aug 1, 2024",
              "Glamping Tent 2",
              <StatusBadge status="Checked Out" />,
              <div style={{ display: "flex", gap: 8 }}>
                <ActionBtn label="View" />
                <ActionBtn label="Edit" color="#737373" />
              </div>,
            ],
          ]}
        />
      </Card>
    </>
  );
}
