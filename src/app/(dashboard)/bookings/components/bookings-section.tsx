"use client";

import {
  StatCard,
  Table,
  StatusBadge,
  Card,
  TabBar,
  Select,
  ActionBtn,
} from "@/components/ui";
import {
  guestList,
  sortOptions,
  calendarDays,
  calendarBookings,
} from "../data";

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
      <div className="grid [grid-template-columns:repeat(3,_1fr)] [gap:14px] [margin-bottom:24px]">
        <StatCard label="New Bookings" value="7" sub="This week" accent />

        <StatCard label="Check-ins Today" value="3" sub="3 arriving" />

        <StatCard label="Check-outs Today" value="2" sub="1 completed" />
      </div>

      <TabBar
        tabs={["Guest List", "Calendar"]}
        active={subTab}
        onChange={setSubTab}
      />

      {subTab === "Guest List" && (
        <Card
          title="Guest Bookings"
          action={
            <div className="flex [gap:8px]">
              <Select options={sortOptions} value={sort} onChange={setSort} />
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
              <span className="font-mono [font-size:12px]">{g.id}</span>,
              <span className="font-medium">{g.name}</span>,
              g.date,
              <StatusBadge status={g.status} />,
              g.paid,
              g.unit,
              <div className="flex [gap:10px]">
                <ActionBtn label="View" onClick={() => setSelectedBooking(i)} />

                <ActionBtn label="Edit" tone="muted" />
              </div>,
            ])}
            onRowClick={setSelectedBooking}
          />
        </Card>
      )}

      {subTab === "Calendar" && (
        <Card title="August 2024 — Booking Calendar">
          <div className="grid [grid-template-columns:repeat(7,_1fr)] [gap:6px]">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div
                key={d}
                className="text-center [font-size:11px] font-semibold text-muted-foreground [padding:6px_0] font-mono [text-transform:uppercase]"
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
                <div className="[font-size:12px] font-semibold text-foreground [margin-bottom:4px]">
                  {d}
                </div>
                {(calendarBookings[d] || []).map((g, i) => (
                  <div
                    key={i}
                    className="[font-size:10.5px] bg-foreground text-white [border-radius:3px] [padding:1px_5px] [margin-bottom:2px] whitespace-nowrap overflow-hidden [text-overflow:ellipsis]"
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
