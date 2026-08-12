import { Table, Card, ActionBtn, StatCard } from "@/components/ui";
import { guestList } from "../data";

export function SummarySection() {
  return (
    <>
      <div className="grid [grid-template-columns:repeat(4,_1fr)] [gap:14px] [margin-bottom:24px]">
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
            <span className="font-medium">{g.name}</span>,
            <span
              style={{
                color:
                  g.checkIn === "✓"
                    ? "var(--color-status-neutral)"
                    : "var(--color-muted-foreground)",
                fontWeight: 600,
              }}
            >
              {g.checkIn}
            </span>,
            <span
              style={{
                color:
                  g.checkOut === "✓"
                    ? "var(--color-status-neutral)"
                    : "var(--color-muted-foreground)",
                fontWeight: 600,
              }}
            >
              {g.checkOut}
            </span>,
            g.room,
            <span className="font-mono [font-size:12px]">{g.bookingId}</span>,
            <div className="flex [gap:10px]">
              <ActionBtn label="View Booking" />
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
