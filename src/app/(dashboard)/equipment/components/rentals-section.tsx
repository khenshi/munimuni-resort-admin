"use client";

import { Button, Table, Badge, Card, MetricCard } from "@/components/ui";
import { recentRentals } from "../data";
import { statusTone } from "../status";

interface RentalsSectionProps {
  setShowRentalDialog: (value: boolean) => void;
}

export function RentalsSection({ setShowRentalDialog }: RentalsSectionProps) {
  return (
    <>
      <div className="grid grid-cols-4 gap-3.5 mb-6">
        <MetricCard label="Active Rentals" value="7" />
        <MetricCard label="Due Today" value="3" variant="accent" />
        <MetricCard label="Overdue" value="1" />
        <MetricCard label="Completed Today" value="5" />
      </div>
      <Card
        title="Rental List"
        action={
          <Button size="sm" onClick={() => setShowRentalDialog(true)}>
            + New Rental
          </Button>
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
            <span className="font-mono text-[11px]">{r.id}</span>,
            r.guest,
            r.equipment,
            r.qty.toString(),
            r.rentalDate,
            r.returnDue,
            "₱500",
            <Badge tone={statusTone(r.status)}>{r.status}</Badge>,
            <div className="flex gap-1.5">
              <Button variant="link">View</Button>
              <Button variant="link" className="text-muted-foreground">
                Edit
              </Button>
              <Button variant="link" className="text-status-neutral">
                Return
              </Button>
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
