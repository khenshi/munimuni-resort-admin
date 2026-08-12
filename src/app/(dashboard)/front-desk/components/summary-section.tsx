import { Table, Card, MetricCard, Button } from "@/components/ui";
import { guestList } from "../data";

export function SummarySection() {
  return (
    <>
      <div className="grid grid-cols-4 gap-3.5 mb-6">
        <MetricCard
          label="Arrivals Today"
          value="3"
          description="2 pending check-in"
        />

        <MetricCard
          label="Departures Today"
          value="2"
          description="1 checked out"
          variant="accent"
        />

        <MetricCard
          label="In-House Guests"
          value="8"
          description="Across 5 units"
        />

        <MetricCard
          label="Available Units"
          value="3"
          description="Ready for guests"
        />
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
            <span className="font-mono text-xs">{g.bookingId}</span>,
            <div className="flex gap-2.5">
              <Button variant="link">View Booking</Button>
            </div>,
          ])}
        />
      </Card>
    </>
  );
}
