import { Button, Dialog } from "@/components/ui";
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
    <Dialog
      title={`Booking Details — ${guestList[selectedBooking].id}`}
      onClose={() => setSelectedBooking(null)}
    >
      <div className="grid grid-cols-2 gap-4 mb-5">
        {[
          ["Guest", guestList[selectedBooking].name],
          ["Unit", guestList[selectedBooking].unit],
          ["Dates", guestList[selectedBooking].date],
          ["Payment Status", guestList[selectedBooking].status],
          ["Amount Paid", guestList[selectedBooking].paid],
          ["Booking ID", guestList[selectedBooking].id],
        ].map(([label, val]) => (
          <div key={label}>
            <p className="m-0 text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.05em] font-mono">
              {label}
            </p>
            <p className="mt-1 mb-0 text-sm text-foreground">{val}</p>
          </div>
        ))}
      </div>
      <div className="flex gap-2.5 justify-end">
        <Button variant="secondary">Record Payment</Button>
        <Button>Check In</Button>
      </div>
    </Dialog>
  );
}
