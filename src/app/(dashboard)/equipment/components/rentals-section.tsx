"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  ActionBtn,
  StatCard,
} from "@/components/ui";
import { recentRentals } from "../data";

interface RentalsSectionProps {
  setShowRentalModal: (value: boolean) => void;
}

export function RentalsSection({ setShowRentalModal }: RentalsSectionProps) {
  return (
    <>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 14,
          marginBottom: 24,
        }}
      >
        <StatCard label="Active Rentals" value="7" />
        <StatCard label="Due Today" value="3" accent />
        <StatCard label="Overdue" value="1" />
        <StatCard label="Completed Today" value="5" />
      </div>
      <Card
        title="Rental List"
        action={
          <Btn size="sm" onClick={() => setShowRentalModal(true)}>
            + New Rental
          </Btn>
        }
      >
        <Table
          headers={[
            "Rental ID",
            "Guest",
            "Equipment",
            "Qty",
            "Rental Date",
            "Expected Return",
            "Fee",
            "Status",
            "Actions",
          ]}
          rows={recentRentals.map((r) => [
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>
              {r.id}
            </span>,
            r.guest,
            r.equipment,
            r.qty.toString(),
            r.rentalDate,
            r.returnDue,
            "₱500",
            <StatusBadge status={r.status} />,
            <div style={{ display: "flex", gap: 6 }}>
              <ActionBtn label="View" />
              <ActionBtn label="Edit" color="#737373" />
              <ActionBtn label="Return" color="#171717" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
