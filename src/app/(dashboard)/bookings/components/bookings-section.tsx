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
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, 1fr)",
          gap: 14,
          marginBottom: 24,
        }}
      >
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
            <div style={{ display: "flex", gap: 8 }}>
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
              <span style={{ fontFamily: "var(--font-mono)", fontSize: 12 }}>
                {g.id}
              </span>,
              <span style={{ fontWeight: 500 }}>{g.name}</span>,
              g.date,
              <StatusBadge status={g.status} />,
              g.paid,
              g.unit,
              <div style={{ display: "flex", gap: 10 }}>
                <ActionBtn label="View" onClick={() => setSelectedBooking(i)} />

                <ActionBtn label="Edit" color="#737373" />
              </div>,
            ])}
            onRowClick={setSelectedBooking}
          />
        </Card>
      )}

      {subTab === "Calendar" && (
        <Card title="August 2024 — Booking Calendar">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7, 1fr)",
              gap: 6,
            }}
          >
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
              <div
                key={d}
                style={{
                  textAlign: "center",
                  fontSize: 11,
                  fontWeight: 600,
                  color: "#737373",
                  padding: "6px 0",
                  fontFamily: "var(--font-mono)",
                  textTransform: "uppercase",
                }}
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
                  border: "1px solid #e5e5e5",
                  borderRadius: 8,
                  padding: "8px 6px",
                  minHeight: 72,
                  background: calendarBookings[d] ? "#e8f2f9" : "#ffffff",
                  cursor: calendarBookings[d] ? "pointer" : "default",
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color: "#0a0a0a",
                    marginBottom: 4,
                  }}
                >
                  {d}
                </div>
                {(calendarBookings[d] || []).map((g, i) => (
                  <div
                    key={i}
                    style={{
                      fontSize: 10.5,
                      background: "#0a0a0a",
                      color: "#FFF",
                      borderRadius: 3,
                      padding: "1px 5px",
                      marginBottom: 2,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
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
