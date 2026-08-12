"use client";

import { Table, Card, ActionBtn, StatCard } from "@/components/ui";
import { guestList } from "../data";

export function SummarySection() {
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
        <StatCard label="Arrivals Today" value="3" sub="2 pending check-in" />

        <StatCard
          label="Departures Today"
          value="2"
          sub="1 checked out"
          accent
        />

        <StatCard label="In-House Guests" value="8" sub="Across 5 units" />

        <StatCard label="Available Units" value="3" sub="Ready for guests" />
      </div>

      <Card title="Today's Guest List">
        <Table
          headers={[
            "Guest Name",
            "Check-in",
            "Check-out",
            "Accommodation",
            "Booking ID",
            "Actions",
          ]}
          rows={guestList.map((g) => [
            <span style={{ fontWeight: 500 }}>{g.name}</span>,
            <span
              style={{
                color: g.checkIn === "✓" ? "#171717" : "#737373",
                fontWeight: 600,
              }}
            >
              {g.checkIn}
            </span>,
            <span
              style={{
                color: g.checkOut === "✓" ? "#171717" : "#737373",
                fontWeight: 600,
              }}
            >
              {g.checkOut}
            </span>,
            g.room,
            <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
              {g.bookingId}
            </span>,
            <div style={{ display: "flex", gap: 10 }}>
              <ActionBtn label="View Booking" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
