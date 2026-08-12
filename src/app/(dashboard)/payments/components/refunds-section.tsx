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
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>
            {r.id}
          </span>,
          r.guest,
          <span style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>
            {r.bookingId}
          </span>,
          r.type,
          r.amount,
          r.reason,
          <StatusBadge status={r.status} />,
          <div style={{ display: "flex", gap: 6 }}>
            <ActionBtn label="View" />
            <ActionBtn label="Process Refund" color="#b91c1c" />
          </div>,
        ])}
      />
    </Card>
  );
}
