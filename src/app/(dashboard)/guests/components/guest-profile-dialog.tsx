"use client";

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
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 16,
          marginBottom: 20,
        }}
      >
        {[
          ["Guest ID", guestDirectory[selectedGuest].id],
          ["Nationality", guestDirectory[selectedGuest].nationality],
          ["Contact", guestDirectory[selectedGuest].contact],
          ["Email", guestDirectory[selectedGuest].email],
          ["Total Bookings", guestDirectory[selectedGuest].bookings.toString()],

          ["Current Status", guestDirectory[selectedGuest].status],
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
      <SectionDivider label="Guest Notes" />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div style={{ background: "var(--bg)", borderRadius: 8, padding: 12 }}>
          <p
            style={{
              margin: "0 0 4px",
              fontSize: 11,
              fontWeight: 600,
              color: "#737373",
              textTransform: "uppercase",
              fontFamily: "var(--font-mono)",
            }}
          >
            Preferences
          </p>
          <p style={{ margin: 0, fontSize: 13 }}>
            Quiet room, high floor preferred
          </p>
        </div>
        <div style={{ background: "var(--bg)", borderRadius: 8, padding: 12 }}>
          <p
            style={{
              margin: "0 0 4px",
              fontSize: 11,
              fontWeight: 600,
              color: "#737373",
              textTransform: "uppercase",
              fontFamily: "var(--font-mono)",
            }}
          >
            Special Requests
          </p>
          <p style={{ margin: 0, fontSize: 13 }}>
            Extra towels, no turndown service
          </p>
        </div>
      </div>
    </Modal>
  );
}
