import { Dialog } from "@/components/ui";
import { guestDirectory } from "../data";

interface GuestProfileDialogProps {
  selectedGuest: number;
  setSelectedGuest: (value: number | null) => void;
}

export function GuestProfileDialog({
  selectedGuest,
  setSelectedGuest,
}: GuestProfileDialogProps) {
  return (
    <Dialog
      title={`Guest Profile — ${guestDirectory[selectedGuest].name}`}
      onClose={() => setSelectedGuest(null)}
    >
      <div className="grid grid-cols-2 gap-4 mb-5">
        {[
          ["Guest ID", guestDirectory[selectedGuest].id],
          ["Nationality", guestDirectory[selectedGuest].nationality],
          ["Contact", guestDirectory[selectedGuest].contact],
          ["Email", guestDirectory[selectedGuest].email],
          ["Total Bookings", guestDirectory[selectedGuest].bookings.toString()],

          ["Current Status", guestDirectory[selectedGuest].status],
        ].map(([label, val]) => (
          <div key={label}>
            <p className="m-0 text-[11px] font-semibold text-muted-foreground uppercase tracking-[0.05em] font-mono">
              {label}
            </p>
            <p className="mt-1 mb-0 text-sm text-foreground">{val}</p>
          </div>
        ))}
      </div>
      <div className="my-[18px] mt-7 flex items-center gap-3">
        <h3 className="m-0 whitespace-nowrap text-xs font-semibold tracking-[0.01em] text-muted-foreground">
          Guest Notes
        </h3>
        <div className="h-px flex-1 bg-border" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-background rounded-lg p-3">
          <p className="mb-1 text-[11px] font-semibold text-muted-foreground uppercase font-mono">
            Preferences
          </p>
          <p className="m-0 text-[13px]">Quiet room, high floor preferred</p>
        </div>
        <div className="bg-background rounded-lg p-3">
          <p className="mb-1 text-[11px] font-semibold text-muted-foreground uppercase font-mono">
            Special Requests
          </p>
          <p className="m-0 text-[13px]">Extra towels, no turndown service</p>
        </div>
      </div>
    </Dialog>
  );
}
