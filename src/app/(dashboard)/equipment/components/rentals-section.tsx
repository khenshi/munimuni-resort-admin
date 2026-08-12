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
      <div className="grid [grid-template-columns:repeat(4,_1fr)] [gap:14px] [margin-bottom:24px]">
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
            <span className="font-mono [font-size:11px]">{r.id}</span>,
            r.guest,
            r.equipment,
            r.qty.toString(),
            r.rentalDate,
            r.returnDue,
            "₱500",
            <StatusBadge status={r.status} />,
            <div className="flex [gap:6px]">
              <ActionBtn label="View" />
              <ActionBtn label="Edit" tone="muted" />
              <ActionBtn label="Return" tone="neutral" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
