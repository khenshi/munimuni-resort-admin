"use client";

import {
  Btn,
  Table,
  StatusBadge,
  Card,
  ActionBtn,
  StatCard,
} from "@/components/ui";
import { paymentList } from "../data";

interface PaymentsSectionProps {
  setShowPayModal: (value: boolean) => void;
}

export function PaymentsSection({ setShowPayModal }: PaymentsSectionProps) {
  return (
    <>
      <div className="grid [grid-template-columns:repeat(4,_1fr)] [gap:14px] [margin-bottom:24px]">
        <StatCard label="Fully Paid" value="38" sub="Bookings" />

        <StatCard label="Partially Paid" value="4" sub="Bookings" accent />

        <StatCard label="Pending Payments" value="2" sub="Bookings" />

        <StatCard label="Refunded" value="2" sub="This month" />
      </div>
      <Card
        title="Payment List"
        action={
          <Btn size="sm" onClick={() => setShowPayModal(true)}>
            + Record Payment
          </Btn>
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
            <span className="font-mono [font-size:11px]">{p.id}</span>,
            <span className="font-medium">{p.guest}</span>,
            <span className="font-mono [font-size:11px]">{p.bookingId}</span>,
            p.type,
            p.amount,
            p.method,
            <StatusBadge status={p.status} />,
            p.date,
            <div className="flex [gap:6px]">
              <ActionBtn label="View" />
              <ActionBtn label="Receipt" tone="muted" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
