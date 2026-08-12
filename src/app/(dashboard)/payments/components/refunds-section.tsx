"use client";

import { Btn, Table, StatusBadge, Card, ActionBtn } from "@/components/ui";
import { refundList } from "../data";

interface RefundsSectionProps {
  setShowRefundModal: (value: boolean) => void;
}

export function RefundsSection({ setShowRefundModal }: RefundsSectionProps) {
  return (
    <Card
      title="Refund List"
      action={
        <Btn size="sm" onClick={() => setShowRefundModal(true)}>
          + Issue Refund
        </Btn>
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
          <span className="font-mono [font-size:11px]">{r.id}</span>,
          r.guest,
          <span className="font-mono [font-size:11px]">{r.bookingId}</span>,
          r.type,
          r.amount,
          r.reason,
          <StatusBadge status={r.status} />,
          <div className="flex [gap:6px]">
            <ActionBtn label="View" />
            <ActionBtn label="Process Refund" tone="destructive" />
          </div>,
        ])}
      />
    </Card>
  );
}
