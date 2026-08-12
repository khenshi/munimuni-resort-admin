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
      <div className="grid [grid-template-columns:1fr_1fr] [gap:16px] [margin-bottom:20px]">
        {[
          ["Guest", guestList[selectedBooking].name],
          ["Unit", guestList[selectedBooking].unit],
          ["Dates", guestList[selectedBooking].date],
          ["Payment Status", guestList[selectedBooking].status],
          ["Amount Paid", guestList[selectedBooking].paid],
          ["Booking ID", guestList[selectedBooking].id],
        ].map(([label, val]) => (
          <div key={label}>
            <p className="[margin:0px] [font-size:11px] font-semibold text-muted-foreground [text-transform:uppercase] [letter-spacing:0.05em] font-mono">
              {label}
            </p>
            <p className="[margin:4px_0_0] [font-size:14px] text-foreground">
              {val}
            </p>
          </div>
        ))}
      </div>
      <div className="flex [gap:10px] justify-end">
        <Btn variant="secondary">Record Payment</Btn>
        <Btn>Check In</Btn>
      </div>
    </Modal>
  );
}
