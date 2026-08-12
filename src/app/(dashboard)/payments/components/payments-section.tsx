"use client";

import { Button, Table, Badge, Card, MetricCard } from "@/components/ui";
import { paymentList } from "../data";
import { statusTone } from "../status";

interface PaymentsSectionProps {
  setShowPayDialog: (value: boolean) => void;
}

export function PaymentsSection({ setShowPayDialog }: PaymentsSectionProps) {
  return (
    <>
      <div className="grid grid-cols-4 gap-3.5 mb-6">
        <MetricCard label="Fully Paid" value="38" description="Bookings" />

        <MetricCard
          label="Partially Paid"
          value="4"
          description="Bookings"
          variant="accent"
        />

        <MetricCard label="Pending Payments" value="2" description="Bookings" />

        <MetricCard label="Refunded" value="2" description="This month" />
      </div>
      <Card
        title="Payment List"
        action={
          <Button size="sm" onClick={() => setShowPayDialog(true)}>
            + Record Payment
          </Button>
        }
      >
        <Table
          headers={[
            "Payment ID",
            "Guest",
            "Booking ID",
            "Type",
            "Amount",
            "Method",
            "Status",
            "Date",
            "Actions",
          ]}
          rows={paymentList.map((p) => [
            <span className="font-mono text-[11px]">{p.id}</span>,
            <span className="font-medium">{p.guest}</span>,
            <span className="font-mono text-[11px]">{p.bookingId}</span>,
            p.type,
            p.amount,
            p.method,
            <Badge tone={statusTone(p.status)}>{p.status}</Badge>,
            p.date,
            <div className="flex gap-1.5">
              <Button variant="link">View</Button>
              <Button variant="link" className="text-muted-foreground">
                Receipt
              </Button>
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
