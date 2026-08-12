import { SectionDivider, Modal } from "@/components/ui";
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
    <Modal
      title={`Guest Profile — ${guestDirectory[selectedGuest].name}`}
      onClose={() => setSelectedGuest(null)}
    >
      <div className="grid [grid-template-columns:1fr_1fr] [gap:16px] [margin-bottom:20px]">
        {[
          ["Guest ID", guestDirectory[selectedGuest].id],
          ["Nationality", guestDirectory[selectedGuest].nationality],
          ["Contact", guestDirectory[selectedGuest].contact],
          ["Email", guestDirectory[selectedGuest].email],
          ["Total Bookings", guestDirectory[selectedGuest].bookings.toString()],

          ["Current Status", guestDirectory[selectedGuest].status],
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
      <SectionDivider label="Guest Notes" />
      <div className="grid [grid-template-columns:1fr_1fr] [gap:12px]">
        <div className="[background:var(--color-background)] [border-radius:8px] [padding:12px]">
          <p className="[margin:0_0_4px] [font-size:11px] font-semibold text-muted-foreground [text-transform:uppercase] font-mono">
            Preferences
          </p>
          <p className="[margin:0px] [font-size:13px]">
            Quiet room, high floor preferred
          </p>
        </div>
        <div className="[background:var(--color-background)] [border-radius:8px] [padding:12px]">
          <p className="[margin:0_0_4px] [font-size:11px] font-semibold text-muted-foreground [text-transform:uppercase] font-mono">
            Special Requests
          </p>
          <p className="[margin:0px] [font-size:13px]">
            Extra towels, no turndown service
          </p>
        </div>
      </div>
    </Modal>
  );
}
