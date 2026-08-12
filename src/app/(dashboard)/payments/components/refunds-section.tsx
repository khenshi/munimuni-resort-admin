"use client";

import { Button, Table, Badge, Card } from "@/components/ui";
import { refundList } from "../data";
import { statusTone } from "../status";

interface RefundsSectionProps {
  setShowRefundDialog: (value: boolean) => void;
}

export function RefundsSection({ setShowRefundDialog }: RefundsSectionProps) {
  return (
    <Card
      title="Refund List"
      action={
        <Button size="sm" onClick={() => setShowRefundDialog(true)}>
          + Issue Refund
        </Button>
      }
    >
      <Table
        headers={[
          "Refund ID",
          "Guest",
          "Booking ID",
          "Type",
          "Amount",
          "Reason",
          "Status",
          "Actions",
        ]}
        rows={refundList.map((r) => [
          <span className="font-mono text-[11px]">{r.id}</span>,
          r.guest,
          <span className="font-mono text-[11px]">{r.bookingId}</span>,
          r.type,
          r.amount,
          r.reason,
          <Badge tone={statusTone(r.status)}>{r.status}</Badge>,
          <div className="flex gap-1.5">
            <Button variant="link">View</Button>
            <Button variant="link" className="text-destructive">
              Process Refund
            </Button>
          </div>,
        ])}
      />
    </Card>
  );
}
