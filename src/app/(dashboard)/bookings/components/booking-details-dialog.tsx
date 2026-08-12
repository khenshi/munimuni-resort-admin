"use client";

import { Btn, Modal } from "@/components/ui";
import { guestList } from "../data";

interface BookingDetailsDialogProps {
  selectedBooking: number;
  setSelectedBooking: (value: number | null) => void;
}

export function BookingDetailsDialog({
  selectedBooking,
  setSelectedBooking,
}: BookingDetailsDialogProps) {
  return (
    <Modal
      title={`Booking Details — ${guestList[selectedBooking].id}`}
      onClose={() => setSelectedBooking(null)}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 16,
          marginBottom: 20,
        }}
      >
        {[
          ["Guest", guestList[selectedBooking].name],
          ["Unit", guestList[selectedBooking].unit],
          ["Dates", guestList[selectedBooking].date],
          ["Payment Status", guestList[selectedBooking].status],
          ["Amount Paid", guestList[selectedBooking].paid],
          ["Booking ID", guestList[selectedBooking].id],
        ].map(([label, val]) => (
          <div key={label}>
            <p
              style={{
                margin: 0,
                fontSize: 11,
                fontWeight: 600,
                color: "#737373",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                fontFamily: "var(--font-mono)",
              }}
            >
              {label}
            </p>
            <p style={{ margin: "4px 0 0", fontSize: 14, color: "#142428" }}>
              {val}
            </p>
          </div>
        ))}
      </div>
      <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
        <Btn variant="secondary">Record Payment</Btn>
        <Btn>Check In</Btn>
      </div>
    </Modal>
  );
}
