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
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(4, 1fr)",
          gap: 14,
          marginBottom: 24,
        }}
      >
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
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>
              {p.id}
            </span>,
            <span style={{ fontWeight: 500 }}>{p.guest}</span>,
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 11 }}>
              {p.bookingId}
            </span>,
            p.type,
            p.amount,
            p.method,
            <StatusBadge status={p.status} />,
            p.date,
            <div style={{ display: "flex", gap: 6 }}>
              <ActionBtn label="View" />
              <ActionBtn label="Receipt" color="#737373" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
