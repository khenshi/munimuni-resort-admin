"use client";

import {
  MetricCard,
  Table,
  Badge,
  Card,
  Tabs,
  Select,
  Button,
} from "@/components/ui";
import {
  guestList,
  sortOptions,
  calendarDays,
  calendarBookings,
} from "../data";
import { statusTone } from "../status";

interface BookingsSectionProps {
  subTab: string;
  setSubTab: (value: string) => void;
  sort: string;
  setSort: (value: string) => void;
  setSelectedBooking: (value: number | null) => void;
}

export function BookingsSection({
  subTab,
  setSubTab,
  sort,
  setSort,
  setSelectedBooking,
}: BookingsSectionProps) {
  return (
    <>
      <div className="grid grid-cols-3 gap-3.5 mb-6">
        <MetricCard
          label="New Bookings"
          value="7"
          description="This week"
          variant="accent"
        />

        <MetricCard
          label="Check-ins Today"
          value="3"
          description="3 arriving"
        />

        <MetricCard
          label="Check-outs Today"
          value="2"
          description="1 completed"
        />
      </div>

      <Tabs
        tabs={["Guest List", "Calendar"]}
        active={subTab}
        onChange={setSubTab}
      />

      {subTab === "Guest List" && (
        <Card
          title="Guest Bookings"
          action={
            <div className="flex gap-2">
              <Select
                options={sortOptions}
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              />
            </div>
          }
        >
          <Table
            headers={[
              "Booking ID",
              "Guest Name",
              "Stay Dates",
              "Payment Status",
              "Amount Paid",
              "Unit",
              "Actions",
            ]}
            rows={guestList.map((g, i) => [
              <span className="font-mono text-xs">{g.id}</span>,
              <span className="font-medium">{g.name}</span>,
              g.date,
              <Badge tone={statusTone(g.status)}>{g.status}</Badge>,
              g.paid,
              g.unit,
              <div className="flex gap-2.5">
                <Button variant="link" onClick={() => setSelectedBooking(i)}>
                  View
                </Button>

                <Button variant="link" className="text-muted-foreground">
                  Edit
                </Button>
              </div>,
            ])}
          />
        </Card>
      )}

      {subTab === "Calendar" && (
        <Card title="August 2024 — Booking Calendar">
          <div className="grid grid-cols-7 gap-1.5">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div
                key={d}
                className="text-center text-[11px] font-semibold text-muted-foreground py-1.5 font-mono uppercase"
              >
                {d}
              </div>
            ))}
            {[...Array(3)].map((_, i) => (
              <div key={`e${i}`} />
            ))}
            {calendarDays.map((d) => (
              <div
                key={d}
                style={{
                  border: "1px solid var(--color-border)",
                  borderRadius: 8,
                  padding: "8px 6px",
                  minHeight: 72,
                  background: calendarBookings[d]
                    ? "var(--color-primary-soft)"
                    : "var(--color-surface)",
                  cursor: calendarBookings[d] ? "pointer" : "default",
                }}
              >
                <div className="text-xs font-semibold text-foreground mb-1">
                  {d}
                </div>
                {(calendarBookings[d] || []).map((g, i) => (
                  <div
                    key={i}
                    className="text-[10.5px] bg-foreground text-white rounded-[3px] px-[5px] py-px mb-0.5 whitespace-nowrap overflow-hidden text-ellipsis"
                  >
                    {g}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}
