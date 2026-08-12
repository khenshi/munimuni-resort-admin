"use client";

import {
  Table,
  StatusBadge,
  Card,
  SectionDivider,
  ActionBtn,
} from "@/components/ui";
import { roomStatusList } from "../data";

export function RoomStatusSection() {
  return (
    <Card title="Accommodation List">
      <Table
        headers={[
          "Accommodation",
          "Current Guest",
          "Booking ID",
          "Status",
          "Last Cleaned",
          "Next Check-in",
          "Actions",
        ]}
        rows={roomStatusList.map((r) => [
          <span style={{ fontWeight: 500 }}>{r.accommodation}</span>,
          r.guest,
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>
            {r.bookingId}
          </span>,
          <StatusBadge status={r.status} />,
          r.lastCleaned,
          r.nextCheckin,
          <div style={{ display: "flex", gap: 6 }}>
            <ActionBtn label="View Details" />
            <ActionBtn label="Update Status" color="#737373" />
          </div>,
        ])}
      />

      <SectionDivider label="Cleaning History" />
      <Table
        headers={[
          "Accommodation",
          "Staff",
          "Cleaning Date",
          "Task Type",
          "Status",
        ]}
        rows={[
          [
            "Cottage A-1",
            "Rosa Dela Cruz",
            "Aug 2, 2024",
            "Stayover Cleaning",
            <StatusBadge status="Completed" />,
          ],

          [
            "Glamping Tent 1",
            "Ana Reyes",
            "Aug 2, 2024",
            "Check-out Cleaning",
            <StatusBadge status="Completed" />,
          ],

          [
            "Deluxe Room 3",
            "Jose Bautista",
            "Aug 1, 2024",
            "Deep Cleaning",
            <StatusBadge status="Completed" />,
          ],
        ]}
      />
    </Card>
  );
}
